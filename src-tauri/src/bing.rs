use std::sync::OnceLock;
use std::time::Duration;

use reqwest::blocking::Client;

use crate::error::{AppError, AppResult};
use crate::models::{BingArchiveResponse, BingImage};

const BING_ARCHIVE: &str = "https://www.bing.com/HPImageArchive.aspx";

fn http_client() -> &'static Client {
    static CLIENT: OnceLock<Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        Client::builder()
            .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) BingWallpaperPro/0.1")
            .connect_timeout(Duration::from_secs(5))
            .timeout(Duration::from_secs(10))
            .build()
            .expect("http client")
    })
}

fn fetch_page(idx: u32, n: u32, mkt: &str) -> AppResult<Vec<BingImage>> {
    let n = n.clamp(1, 8);
    let idx = idx.min(15);
    let url = format!(
        "{BING_ARCHIVE}?format=js&idx={idx}&n={n}&mkt={}",
        urlencoding::encode(mkt)
    );

    let resp = http_client().get(&url).send()?.error_for_status()?;
    let body: BingArchiveResponse = resp.json()?;
    Ok(body.images)
}

/// 单次请求最近 n 天（Bing 实际约 ≤8）。
pub fn fetch_archive(days: u32, mkt: &str) -> AppResult<Vec<BingImage>> {
    let images = fetch_page(0, days.clamp(1, 8), mkt)?;
    if images.is_empty() {
        return Err(AppError::msg("Bing 未返回任何壁纸数据"));
    }
    Ok(images)
}

/// 启动/同步用：一次拉满近 8 天即可，避免多次 idx 请求拖慢。
pub fn fetch_archive_max(mkt: &str) -> AppResult<Vec<BingImage>> {
    fetch_archive(8, mkt)
}
