use crate::error::{AppError, AppResult};
use crate::models::{BingArchiveResponse, BingImage};

const BING_ARCHIVE: &str = "https://www.bing.com/HPImageArchive.aspx";

/// Bing 接口最多大约返回 7~8 条，这里保护上限。
pub fn fetch_archive(days: u32, mkt: &str) -> AppResult<Vec<BingImage>> {
    let n = days.clamp(1, 8);
    let url = format!(
        "{BING_ARCHIVE}?format=js&idx=0&n={n}&mkt={}",
        urlencoding::encode(mkt)
    );

    let client = reqwest::blocking::Client::builder()
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) BingWallpaperPro/0.1")
        .connect_timeout(std::time::Duration::from_secs(6))
        .timeout(std::time::Duration::from_secs(12))
        .build()?;

    let resp = client.get(&url).send()?.error_for_status()?;
    let body: BingArchiveResponse = resp.json()?;
    if body.images.is_empty() {
        return Err(AppError::msg("Bing 未返回任何壁纸数据"));
    }
    Ok(body.images)
}
