use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub save_directory: String,
    pub auto_check_interval: u32,
    pub image_quality: String,
    pub default_mode: String,
    pub show_notifications: bool,
    /// 历史列表默认加载条数上限参考
    pub download_history_days: u32,
    /// 是否扫描/展示仅来自本地目录的条目（source=local）
    #[serde(default)]
    pub show_local_directory: bool,
    /// 同步 Bing 时是否立即下载缩略图与配置质量到本地
    #[serde(default = "default_true")]
    pub auto_download_on_sync: bool,
    /// 清理时保留最近 N 天的壁纸文件与记录
    #[serde(default = "default_keep_days")]
    pub cleanup_keep_days: u32,
}

fn default_true() -> bool {
    true
}

fn default_keep_days() -> u32 {
    60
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
            download_history_days: 60,
            show_local_directory: false,
            auto_download_on_sync: true,
            cleanup_keep_days: 60,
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
    pub source: String,
    pub thumb_path: Option<String>,
    pub full_path: Option<String>,
    pub file_size: Option<i64>,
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

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageStats {
    pub wallpaper_count: i64,
    pub file_count: i64,
    pub total_bytes: i64,
    pub save_directory: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupResult {
    pub deleted_records: u32,
    pub deleted_files: u32,
    pub freed_bytes: u64,
    pub kept_days: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncResult {
    pub upserted: u32,
    pub downloaded: u32,
    pub local_imported: u32,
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
