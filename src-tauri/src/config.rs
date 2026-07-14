use std::fs;
use std::path::{Path, PathBuf};

use crate::error::{AppError, AppResult};
use crate::models::AppSettings;

pub fn app_data_dir() -> AppResult<PathBuf> {
    let base = dirs::data_dir()
        .or_else(dirs::home_dir)
        .ok_or_else(|| AppError::msg("无法定位用户数据目录"))?;
    let dir = base.join("BingWallpaperPro");
    fs::create_dir_all(&dir)?;
    Ok(dir)
}

pub fn settings_path() -> AppResult<PathBuf> {
    Ok(app_data_dir()?.join("settings.json"))
}

pub fn db_path() -> AppResult<PathBuf> {
    Ok(app_data_dir()?.join("wallpapers.db"))
}

pub fn load_settings() -> AppResult<AppSettings> {
    let path = settings_path()?;
    if !path.exists() {
        let defaults = AppSettings::default();
        save_settings(&defaults)?;
        ensure_save_dir(&defaults.save_directory)?;
        return Ok(defaults);
    }

    let raw = fs::read_to_string(&path)?;
    let mut settings: AppSettings = serde_json::from_str(&raw)?;
    // merge defaults for forward compatibility
    let defaults = AppSettings::default();
    if settings.save_directory.trim().is_empty() {
        settings.save_directory = defaults.save_directory;
    }
    if settings.auto_check_interval == 0 {
        settings.auto_check_interval = defaults.auto_check_interval;
    }
    if settings.download_history_days == 0 {
        settings.download_history_days = defaults.download_history_days;
    }
    if settings.image_quality != "UHD" && settings.image_quality != "1080P" {
        settings.image_quality = defaults.image_quality;
    }
    ensure_save_dir(&settings.save_directory)?;
    Ok(settings)
}

pub fn save_settings(settings: &AppSettings) -> AppResult<()> {
    ensure_save_dir(&settings.save_directory)?;
    let path = settings_path()?;
    let raw = serde_json::to_string_pretty(settings)?;
    fs::write(path, raw)?;
    Ok(())
}

pub fn ensure_save_dir(dir: &str) -> AppResult<()> {
    let path = Path::new(dir);
    fs::create_dir_all(path)?;
    Ok(())
}
