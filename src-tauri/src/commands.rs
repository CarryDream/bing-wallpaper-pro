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

#[tauri::command]
pub fn get_settings(state: State<'_, Arc<AppState>>) -> AppSettings {
    state.settings.lock().clone()
}

#[tauri::command]
pub fn save_settings(state: State<'_, Arc<AppState>>, settings: AppSettings) -> AppResult<AppSettings> {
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
    *state.settings.lock() = next.clone();
    Ok(next)
}

#[tauri::command]
pub fn sync_bing(state: State<'_, Arc<AppState>>) -> AppResult<u32> {
    let images = bing::fetch_archive(7, "zh-CN")?;
    let n = state.with_db(|conn| db::upsert_bing_images(conn, &images))?;
    Ok(n as u32)
}

#[tauri::command]
pub fn list_history(
    state: State<'_, Arc<AppState>>,
    limit: Option<u32>,
    offset: Option<u32>,
) -> AppResult<HistoryPage> {
    let settings = state.settings.lock().clone();
    let quality = Quality::from_settings(&settings.image_quality).as_str();
    let limit = limit.unwrap_or(settings.download_history_days).max(1);
    let offset = offset.unwrap_or(0);

    state.with_db(|conn| {
        let total = db::count_wallpapers(conn)?;
        let items = db::list_wallpapers(conn, limit, offset, quality)?;
        Ok(HistoryPage { items, total })
    })
}

#[tauri::command]
pub fn get_today(state: State<'_, Arc<AppState>>) -> AppResult<Option<WallpaperItem>> {
    let settings = state.settings.lock().clone();
    let quality = Quality::from_settings(&settings.image_quality).as_str();
    state.with_db(|conn| db::get_latest(conn, quality))
}

#[tauri::command]
pub fn ensure_preview(
    state: State<'_, Arc<AppState>>,
    id: i64,
    kind: String,
) -> AppResult<String> {
    let settings = state.settings.lock().clone();
    let save_dir = PathBuf::from(&settings.save_directory);
    let quality = if kind == "thumb" {
        Quality::Thumb
    } else {
        Quality::from_settings(&settings.image_quality)
    };

    state.with_db(|conn| {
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
}

#[tauri::command]
pub fn set_wallpaper(
    state: State<'_, Arc<AppState>>,
    id: i64,
    mode: String,
) -> AppResult<SetWallpaperResult> {
    let settings = state.settings.lock().clone();
    let save_dir = PathBuf::from(&settings.save_directory);
    let quality = Quality::from_settings(&settings.image_quality);

    let (title, path) = state.with_db(|conn| {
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
        "left" => *state.current_left.lock() = Some(path.clone()),
        "right" => *state.current_right.lock() = Some(path.clone()),
        _ => {
            *state.current_left.lock() = Some(path.clone());
            *state.current_right.lock() = Some(path.clone());
        }
    }

    // fill missing side with current path so single side set still works
    if state.current_left.lock().is_none() {
        *state.current_left.lock() = Some(path.clone());
    }
    if state.current_right.lock().is_none() {
        *state.current_right.lock() = Some(path.clone());
    }

    let left = state.current_left.lock().clone().unwrap();
    let right = state.current_right.lock().clone().unwrap();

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

    state.with_db(|conn| {
        db::record_apply(conn, id, &mode, &applied.to_string_lossy())
    })?;

    Ok(SetWallpaperResult {
        mode,
        applied_path: applied.to_string_lossy().to_string(),
        title,
    })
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
    state.with_db(|conn| {
        db::record_apply(conn, today.id, "both", &path.to_string_lossy())
    })?;

    Ok(Some(SetWallpaperResult {
        mode: "both".into(),
        applied_path: path.to_string_lossy().to_string(),
        title: today.title,
    }))
}

#[tauri::command]
pub fn check_update_silent(state: State<'_, Arc<AppState>>) -> AppResult<Option<SetWallpaperResult>> {
    check_update_silent_inner(&state)
}

/// Prefetch thumbs for recent items so history list loads faster.
#[tauri::command]
pub fn prefetch_thumbs(state: State<'_, Arc<AppState>>, limit: Option<u32>) -> AppResult<u32> {
    let settings = state.settings.lock().clone();
    let save_dir = PathBuf::from(&settings.save_directory);
    let limit = limit.unwrap_or(settings.download_history_days);

    state.with_db(|conn| {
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
}
