use std::path::PathBuf;
use std::sync::Arc;

use chrono::{Duration, Local};
use parking_lot::Mutex;
use tauri::State;

use crate::bing;
use crate::config;
use crate::db;
use crate::download::{self, Quality};
use crate::error::{AppError, AppResult};
use crate::image_ops;
use crate::models::{
    AppSettings, CleanupResult, HistoryPage, SetWallpaperResult, StorageStats, SyncResult,
    WallpaperItem,
};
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

async fn run_blocking<T, F>(f: F) -> AppResult<T>
where
    T: Send + 'static,
    F: FnOnce() -> AppResult<T> + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(|e| AppError::msg(format!("后台任务失败: {e}")))?
}

fn normalize_settings(mut next: AppSettings) -> AppSettings {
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
    if next.cleanup_keep_days < 7 {
        next.cleanup_keep_days = 7;
    }
    if next.cleanup_keep_days > 3650 {
        next.cleanup_keep_days = 3650;
    }
    if next.image_quality != "UHD" && next.image_quality != "1080P" {
        next.image_quality = "UHD".into();
    }
    next
}

/// 同步 Bing：写元数据 → 检查本地文件 → 缺失则下载并记路径 → 可选扫描本地目录
/// `force_download`: 启动静默同步时强制补齐本地文件（忽略「同步时下载」开关）
///
/// 启动加速策略（force_download=true）：
/// - 近 7 天：只补 **缩略图 + 1080P**（列表/预览够用）
/// - **仅今日**：再补配置质量（UHD 可能很大）
/// 设壁纸时仍会按需下载 UHD。
pub fn sync_from_bing_inner(state: &AppState, force_download: bool) -> AppResult<SyncResult> {
    let images = bing::fetch_archive_max("zh-CN")?;
    let settings = state.settings.lock().clone();
    let save_dir = PathBuf::from(&settings.save_directory);
    let quality = Quality::from_settings(&settings.image_quality);
    let should_download = force_download || settings.auto_download_on_sync;

    let mut downloaded = 0u32;
    let mut local_imported = 0u32;

    let upserted = state.with_db(|conn| {
        let n = db::upsert_bing_images(conn, &images)?;

        if should_download {
            for (i, img) in images.iter().enumerate() {
                let Some(id) = db::get_id_by_startdate(conn, &img.startdate)? else {
                    continue;
                };

                // 缩略图：历史列表用，体积小
                if let Ok((_, true)) = download::ensure_image(
                    conn,
                    id,
                    &img.startdate,
                    &img.url,
                    Quality::Thumb,
                    &save_dir,
                ) {
                    downloaded += 1;
                }

                // 1080P：UI 预览用（远小于 UHD）
                if let Ok((_, true)) = download::ensure_image(
                    conn,
                    id,
                    &img.startdate,
                    &img.url,
                    Quality::P1080,
                    &save_dir,
                ) {
                    downloaded += 1;
                }

                // 启动静默：只有今天才拉配置质量（可能是 UHD）
                // 手动同步（force=false 且开了 auto_download）：仍只对今天拉 UHD，避免再次拖很久
                let is_today = i == 0;
                if is_today && quality == Quality::Uhd {
                    if let Ok((_, true)) = download::ensure_image(
                        conn,
                        id,
                        &img.startdate,
                        &img.url,
                        Quality::Uhd,
                        &save_dir,
                    ) {
                        downloaded += 1;
                    }
                }
            }
        }

        if settings.show_local_directory {
            local_imported = db::import_local_directory(conn, &save_dir)? as u32;
        }

        Ok(n as u32)
    })?;

    Ok(SyncResult {
        upserted,
        downloaded,
        local_imported,
    })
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
        let next = normalize_settings(settings);
        config::save_settings(&next)?;
        *st.settings.lock() = next.clone();
        Ok(next)
    })
    .await
}

#[tauri::command]
pub async fn sync_bing(state: State<'_, Arc<AppState>>) -> AppResult<SyncResult> {
    let st = state.inner().clone();
    run_blocking(move || sync_from_bing_inner(&st, false)).await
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
        let limit = limit
            .unwrap_or(settings.download_history_days.max(30))
            .clamp(1, 500);
        let offset = offset.unwrap_or(0);
        let include_local = settings.show_local_directory;

        st.with_db(|conn| {
            if include_local {
                let save_dir = PathBuf::from(&settings.save_directory);
                let _ = db::import_local_directory(conn, &save_dir);
            }
            let total = db::count_wallpapers(conn, include_local)?;
            let items = db::list_wallpapers(conn, limit, offset, quality, include_local)?;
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
            _ => Quality::P1080,
        };

        st.with_db(|conn| {
            let item = db::get_wallpaper(conn, id, quality.as_str())?
                .ok_or_else(|| AppError::msg("壁纸不存在"))?;
            let path = download::ensure_image_path(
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
            let path = download::ensure_image_path(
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
    // 轻量同步：只拉今天 + 下载配置质量
    let images = bing::fetch_archive(1, "zh-CN")?;
    let settings = state.settings.lock().clone();
    let save_dir = PathBuf::from(&settings.save_directory);
    let quality = Quality::from_settings(&settings.image_quality);

    state.with_db(|conn| {
        db::upsert_bing_images(conn, &images)?;
        Ok(())
    })?;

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
        let p = download::ensure_image_path(
            conn,
            today.id,
            &today.startdate,
            &today.bing_url,
            quality,
            &save_dir,
        )?;
        let _ = download::ensure_image_path(
            conn,
            today.id,
            &today.startdate,
            &today.bing_url,
            Quality::Thumb,
            &save_dir,
        );
        Ok(p)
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
        let include_local = settings.show_local_directory;

        st.with_db(|conn| {
            let items = db::list_wallpapers(conn, limit, 0, "UHD", include_local)?;
            let mut n = 0u32;
            for item in items {
                if item.bing_url.trim().is_empty() {
                    continue;
                }
                if let Ok((_, true)) = download::ensure_image(
                    conn,
                    item.id,
                    &item.startdate,
                    &item.bing_url,
                    Quality::Thumb,
                    &save_dir,
                ) {
                    n += 1;
                }
            }
            Ok(n)
        })
    })
    .await
}

#[tauri::command]
pub async fn get_storage_stats(state: State<'_, Arc<AppState>>) -> AppResult<StorageStats> {
    let st = state.inner().clone();
    run_blocking(move || {
        let settings = st.settings.lock().clone();
        st.with_db(|conn| db::storage_stats(conn, &settings.save_directory))
    })
    .await
}

/// keep_days: 保留最近 N 天；None 则用设置里的 cleanup_keep_days
#[tauri::command]
pub async fn cleanup_storage(
    state: State<'_, Arc<AppState>>,
    keep_days: Option<u32>,
) -> AppResult<CleanupResult> {
    let st = state.inner().clone();
    run_blocking(move || {
        let settings = st.settings.lock().clone();
        let days = keep_days.unwrap_or(settings.cleanup_keep_days).max(7);
        let cutoff = (Local::now() - Duration::days(days as i64))
            .format("%Y%m%d")
            .to_string();
        let save_dir = PathBuf::from(&settings.save_directory);

        let mut result =
            st.with_db(|conn| db::cleanup_older_than(conn, &cutoff, &save_dir))?;
        result.kept_days = days;
        Ok(result)
    })
    .await
}
