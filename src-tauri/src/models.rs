use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub save_directory: String,
    pub auto_check_interval: u32,
    pub image_quality: String,
    pub default_mode: String,
    pub show_notifications: bool,
    pub download_history_days: u32,
}

impl Default for AppSettings {
    fn default() -> Self {
        let pictures = dirs::picture_dir()
            .or_else(dirs::home_dir)
            .unwrap_or_else(|| std::path::PathBuf::from("."));
        let save = pictures.join("BingWallpapers");
        Self {
            save_directory: save.to_string_lossy().to_string(),
            auto_check_interval: 2,
            image_quality: "UHD".into(),
            default_mode: "both".into(),
            show_notifications: true,
            download_history_days: 15,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WallpaperItem {
    pub id: i64,
    pub startdate: String,
    pub title: String,
    pub copyright: Option<String>,
    pub bing_url: String,
    pub thumb_path: Option<String>,
    pub full_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryPage {
    pub items: Vec<WallpaperItem>,
    pub total: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetWallpaperResult {
    pub mode: String,
    pub applied_path: String,
    pub title: String,
}

#[derive(Debug, Deserialize)]
pub struct BingArchiveResponse {
    pub images: Vec<BingImage>,
}

#[derive(Debug, Deserialize)]
pub struct BingImage {
    pub startdate: String,
    pub title: Option<String>,
    pub copyright: Option<String>,
    pub url: String,
}
