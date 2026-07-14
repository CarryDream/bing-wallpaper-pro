use std::collections::BTreeMap;

use crate::error::{AppError, AppResult};
use crate::models::{BingArchiveResponse, BingImage};

const BING_ARCHIVE: &str = "https://www.bing.com/HPImageArchive.aspx";

fn fetch_page(idx: u32, n: u32, mkt: &str) -> AppResult<Vec<BingImage>> {
    let n = n.clamp(1, 8);
    let idx = idx.min(15);
    let url = format!(
        "{BING_ARCHIVE}?format=js&idx={idx}&n={n}&mkt={}",
        urlencoding::encode(mkt)
    );

    let client = reqwest::blocking::Client::builder()
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) BingWallpaperPro/0.1")
        .connect_timeout(std::time::Duration::from_secs(6))
        .timeout(std::time::Duration::from_secs(12))
        .build()?;

    let resp = client.get(&url).send()?.error_for_status()?;
    let body: BingArchiveResponse = resp.json()?;
    Ok(body.images)
}

/// 兼容旧调用：最多 n 条（Bing 单次 n≤8）。
pub fn fetch_archive(days: u32, mkt: &str) -> AppResult<Vec<BingImage>> {
    let images = fetch_page(0, days.clamp(1, 8), mkt)?;
    if images.is_empty() {
        return Err(AppError::msg("Bing 未返回任何壁纸数据"));
    }
    Ok(images)
}

/// 尽量拉满 Bing 公开接口可返回的历史（通常约 7~8 天，偶发略多）。
/// 通过多个 idx 请求合并去重。
pub fn fetch_archive_max(mkt: &str) -> AppResult<Vec<BingImage>> {
    let mut by_date: BTreeMap<String, BingImage> = BTreeMap::new();

    // idx=0 近 8 天；再试 idx=7 覆盖边界
    for (idx, n) in [(0u32, 8u32), (7, 8), (8, 8)] {
        match fetch_page(idx, n, mkt) {
            Ok(list) => {
                for img in list {
                    if img.startdate.trim().is_empty() || img.url.trim().is_empty() {
                        continue;
                    }
                    by_date.entry(img.startdate.clone()).or_insert(img);
                }
            }
            Err(e) => {
                // 部分 idx 会失败，不致命
                eprintln!("Bing idx={idx} 拉取跳过: {e}");
            }
        }
    }

    if by_date.is_empty() {
        return Err(AppError::msg("Bing 未返回任何壁纸数据"));
    }

    // 新到旧
    Ok(by_date.into_values().rev().collect())
}
