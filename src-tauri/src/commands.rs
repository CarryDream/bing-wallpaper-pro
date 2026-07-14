use std::path::PathBuf;
use std::sync::Arc;

use parking_lot::Mutex;
use tauri::State;

use crate::bing;
use crate::config;
use crate::db;
use crate::download::{self, Quality};
use crate::error::{AppError, AppResult};
use crate::image_ops;
use crate::models::{AppSettings, HistoryPage, SetWallpaperResult, WallpaperItem};
use crate::wallpaper;

pub struct AppState {
    pub settings: Mutex<AppSettings>,
    pub current_left: Mutex<Option<PathBuf>>,
    pub current_right: Mutex<Option<PathBuf>>,
}

impl AppState {
    pub fn new(settings: AppSettings) -> Self {
        Self {
            settings: Mutex::new(settings),
            current_left: Mutex::new(None),
            current_right: Mutex::new(None),
        }
    }

    fn with_db<T>(&self, f: impl FnOnce(&rusqlite::Connection) -> AppResult<T>) -> AppResult<T> {
        let path = config::db_path()?;
        let conn = db::open_db(&path)?;
        f(&conn)
    }
}

/// Run blocking I/O off the UI/async runtime so the WebView stays responsive.
async fn run_blocking<T, F>(f: F) -> AppResult<T>
where
    T: Send + 'static,
    F: FnOnce() -> AppResult<T> + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(|e| AppError::msg(format!("后台任务失败: {e}")))?
}

#[tauri::command]
pub async fn get_settings(state: State<'_, Arc<AppState>>) -> Result<AppSettings, AppError> {
    Ok(state.settings.lock().clone())
}

#[tauri::command]
pub async fn save_settings(
    state: State<'_, Arc<AppState>>,
    settings: AppSettings,
) -> AppResult<AppSettings> {
    let st = state.inner().clone();
    run_blocking(move || {
        let mut next = settings;
        if next.auto_check_interval < 1 {
            next.auto_check_interval = 1;
        }
        if next.auto_check_interval > 24 {
            next.auto_check_interval = 24;
        }
        if next.download_history_days < 1 {
            next.download_history_days = 1;
        }
        if next.download_history_days > 365 {
            next.download_history_days = 365;
        }
        if next.image_quality != "UHD" && next.image_quality != "1080P" {
            next.image_quality = "UHD".into();
        }
        config::save_settings(&next)?;
        *st.settings.lock() = next.clone();
        Ok(next)
    })
    .await
}

#[tauri::command]
pub async fn sync_bing(state: State<'_, Arc<AppState>>) -> AppResult<u32> {
    let st = state.inner().clone();
    run_blocking(move || {
        // 尽量拉满 Bing 可公开获取的天数（约 7~8 天）
        let images = bing::fetch_archive_max("zh-CN")?;
        let settings = st.settings.lock().clone();
        let save_dir = PathBuf::from(&settings.save_directory);
        let n = st.with_db(|conn| {
            let upserted = db::upsert_bing_images(conn, &images)?;
            // 扫描本地目录，把旧缓存/迁移图补进图库
            let _ = db::import_local_directory(conn, &save_dir);
            Ok(upserted)
        })?;
        Ok(n as u32)
    })
    .await
}

#[tauri::command]
pub async fn list_history(
    state: State<'_, Arc<AppState>>,
    limit: Option<u32>,
    offset: Option<u32>,
) -> AppResult<HistoryPage> {
    let st = state.inner().clone();
    run_blocking(move || {
        let settings = st.settings.lock().clone();
        let quality = Quality::from_settings(&settings.image_quality).as_str();
        // 默认按设置展示天数；前端可传更大 limit 做「加载更多」
        // 下限 1，上限 500，避免一次拉爆
        let limit = limit
            .unwrap_or(settings.download_history_days.max(30))
            .clamp(1, 500);
        let offset = offset.unwrap_or(0);
        st.with_db(|conn| {
            // 列表前顺带扫一次本地目录（很快，幂等）
            let save_dir = PathBuf::from(&settings.save_directory);
            let _ = db::import_local_directory(conn, &save_dir);
            let total = db::count_wallpapers(conn)?;
            let items = db::list_wallpapers(conn, limit, offset, quality)?;
            Ok(HistoryPage { items, total })
        })
    })
    .await
}

#[tauri::command]
pub async fn get_today(state: State<'_, Arc<AppState>>) -> AppResult<Option<WallpaperItem>> {
    let st = state.inner().clone();
    run_blocking(move || {
        let settings = st.settings.lock().clone();
        let quality = Quality::from_settings(&settings.image_quality).as_str();
        st.with_db(|conn| db::get_latest(conn, quality))
    })
    .await
}

/// kind: "thumb" | "preview" | "full"
/// - thumb: small list thumbnail
/// - preview: 1080P for UI (fast)
/// - full: configured quality (may be UHD)
#[tauri::command]
pub async fn ensure_preview(
    state: State<'_, Arc<AppState>>,
    id: i64,
    kind: String,
) -> AppResult<String> {
    let st = state.inner().clone();
    run_blocking(move || {
        let settings = st.settings.lock().clone();
        let save_dir = PathBuf::from(&settings.save_directory);
        let quality = match kind.as_str() {
            "thumb" => Quality::Thumb,
            "full" => Quality::from_settings(&settings.image_quality),
            // UI preview always prefers 1080P for speed
            _ => Quality::P1080,
        };

        st.with_db(|conn| {
            let item = db::get_wallpaper(conn, id, quality.as_str())?
                .ok_or_else(|| AppError::msg("壁纸不存在"))?;
            let path = download::ensure_image(
                conn,
                item.id,
                &item.startdate,
                &item.bing_url,
                quality,
                &save_dir,
            )?;
            Ok(path.to_string_lossy().to_string())
        })
    })
    .await
}

#[tauri::command]
pub async fn set_wallpaper(
    state: State<'_, Arc<AppState>>,
    id: i64,
    mode: String,
) -> AppResult<SetWallpaperResult> {
    let st = state.inner().clone();
    run_blocking(move || {
        let settings = st.settings.lock().clone();
        let save_dir = PathBuf::from(&settings.save_directory);
        let quality = Quality::from_settings(&settings.image_quality);

        let (title, path) = st.with_db(|conn| {
            let item = db::get_wallpaper(conn, id, quality.as_str())?
                .ok_or_else(|| AppError::msg("壁纸不存在"))?;
            let path = download::ensure_image(
                conn,
                item.id,
                &item.startdate,
                &item.bing_url,
                quality,
                &save_dir,
            )?;
            Ok((item.title, path))
        })?;

        match mode.as_str() {
            "left" => *st.current_left.lock() = Some(path.clone()),
            "right" => *st.current_right.lock() = Some(path.clone()),
            _ => {
                *st.current_left.lock() = Some(path.clone());
                *st.current_right.lock() = Some(path.clone());
            }
        }

        if st.current_left.lock().is_none() {
            *st.current_left.lock() = Some(path.clone());
        }
        if st.current_right.lock().is_none() {
            *st.current_right.lock() = Some(path.clone());
        }

        let left = st.current_left.lock().clone().unwrap();
        let right = st.current_right.lock().clone().unwrap();

        let applied = if left == right {
            wallpaper::set_registry_style("10")?;
            wallpaper::apply_wallpaper(&left)?;
            left
        } else {
            let (w, h) = wallpaper::virtual_screen_size();
            let stitched = image_ops::stitch_dual(&left, &right, w, h, &save_dir)?;
            wallpaper::set_registry_style("22")?;
            wallpaper::apply_wallpaper(&stitched)?;
            stitched
        };

        st.with_db(|conn| db::record_apply(conn, id, &mode, &applied.to_string_lossy()))?;

        Ok(SetWallpaperResult {
            mode,
            applied_path: applied.to_string_lossy().to_string(),
            title,
        })
    })
    .await
}

pub fn check_update_silent_inner(state: &AppState) -> AppResult<Option<SetWallpaperResult>> {
    let settings = state.settings.lock().clone();
    let images = bing::fetch_archive(1, "zh-CN")?;
    state.with_db(|conn| db::upsert_bing_images(conn, &images))?;

    let quality = Quality::from_settings(&settings.image_quality);
    let save_dir = PathBuf::from(&settings.save_directory);

    let today = state.with_db(|conn| db::get_latest(conn, quality.as_str()))?;
    let Some(today) = today else {
        return Ok(None);
    };

    let already = state.with_db(|conn| db::get_local_file(conn, today.id, quality.as_str()))?;
    if let Some(p) = already {
        if PathBuf::from(p).exists() {
            return Ok(None);
        }
    }

    let path = state.with_db(|conn| {
        download::ensure_image(
            conn,
            today.id,
            &today.startdate,
            &today.bing_url,
            quality,
            &save_dir,
        )
    })?;

    *state.current_left.lock() = Some(path.clone());
    *state.current_right.lock() = Some(path.clone());
    wallpaper::set_registry_style("10")?;
    wallpaper::apply_wallpaper(&path)?;
    state.with_db(|conn| db::record_apply(conn, today.id, "both", &path.to_string_lossy()))?;

    Ok(Some(SetWallpaperResult {
        mode: "both".into(),
        applied_path: path.to_string_lossy().to_string(),
        title: today.title,
    }))
}

#[tauri::command]
pub async fn check_update_silent(
    state: State<'_, Arc<AppState>>,
) -> AppResult<Option<SetWallpaperResult>> {
    let st = state.inner().clone();
    run_blocking(move || check_update_silent_inner(&st)).await
}

/// Prefetch thumbs for recent items so history list loads faster.
#[tauri::command]
pub async fn prefetch_thumbs(
    state: State<'_, Arc<AppState>>,
    limit: Option<u32>,
) -> AppResult<u32> {
    let st = state.inner().clone();
    run_blocking(move || {
        let settings = st.settings.lock().clone();
        let save_dir = PathBuf::from(&settings.save_directory);
        let limit = limit.unwrap_or(settings.download_history_days);

        st.with_db(|conn| {
            let items = db::list_wallpapers(conn, limit, 0, "UHD")?;
            let mut n = 0u32;
            for item in items {
                if download::ensure_image(
                    conn,
                    item.id,
                    &item.startdate,
                    &item.bing_url,
                    Quality::Thumb,
                    &save_dir,
                )
                .is_ok()
                {
                    n += 1;
                }
            }
            Ok(n)
        })
    })
    .await
}
