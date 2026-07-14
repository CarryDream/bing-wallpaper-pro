use std::fs;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::Duration;

use reqwest::blocking::Client;
use rusqlite::Connection;

use crate::db;
use crate::error::{AppError, AppResult};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Quality {
    Thumb,
    P1080,
    Uhd,
}

impl Quality {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Thumb => "thumb",
            Self::P1080 => "1080P",
            Self::Uhd => "UHD",
        }
    }

    pub fn from_settings(s: &str) -> Self {
        if s.eq_ignore_ascii_case("1080P") || s.eq_ignore_ascii_case("1080p") {
            Self::P1080
        } else {
            Self::Uhd
        }
    }
}

fn http_client() -> &'static Client {
    static CLIENT: OnceLock<Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        Client::builder()
            .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) BingWallpaperPro/0.1")
            .connect_timeout(Duration::from_secs(5))
            .timeout(Duration::from_secs(25))
            .pool_max_idle_per_host(4)
            .build()
            .expect("http client")
    })
}

fn build_image_url(bing_url: &str, quality: Quality) -> String {
    let suffix = match quality {
        Quality::Uhd => bing_url.replace("_1920x1080", "_UHD"),
        Quality::P1080 => bing_url.replace("_UHD", "_1920x1080"),
        Quality::Thumb => bing_url
            .replace("_UHD", "_400x240")
            .replace("_1920x1080", "_400x240"),
    };
    if suffix.starts_with("http") {
        suffix
    } else {
        format!("https://www.bing.com{suffix}")
    }
}

fn filename(startdate: &str, quality: Quality) -> String {
    match quality {
        Quality::Thumb => format!("Bing_{startdate}_thumb.jpg"),
        Quality::P1080 => format!("Bing_{startdate}_1080P.jpg"),
        Quality::Uhd => format!("Bing_{startdate}_UHD.jpg"),
    }
}

fn download_bytes(url: &str) -> AppResult<Vec<u8>> {
    let resp = http_client().get(url).send()?;
    if !resp.status().is_success() {
        return Err(AppError::msg(format!(
            "下载失败 HTTP {}: {url}",
            resp.status()
        )));
    }
    Ok(resp.bytes()?.to_vec())
}

/// 若文件已在本地/库中，返回 true 表示未真正下载。
pub fn ensure_image(
    conn: &Connection,
    wallpaper_id: i64,
    startdate: &str,
    bing_url: &str,
    quality: Quality,
    save_dir: &Path,
) -> AppResult<(PathBuf, bool)> {
    if let Some(existing) = db::get_local_file(conn, wallpaper_id, quality.as_str())? {
        let path = PathBuf::from(&existing);
        if path.exists() {
            return Ok((path, false));
        }
    }

    fs::create_dir_all(save_dir)?;
    let path = save_dir.join(filename(startdate, quality));

    if path.exists() {
        let size = fs::metadata(&path)?.len();
        db::upsert_local_file(
            conn,
            wallpaper_id,
            quality.as_str(),
            &path.to_string_lossy(),
            size,
        )?;
        return Ok((path, false));
    }

    if bing_url.trim().is_empty() {
        for q in [Quality::Uhd, Quality::P1080, Quality::Thumb] {
            if let Some(p) = db::get_local_file(conn, wallpaper_id, q.as_str())? {
                let pb = PathBuf::from(&p);
                if pb.exists() {
                    return Ok((pb, false));
                }
            }
        }
        return Err(AppError::msg(format!(
            "本地图 {startdate} 无可用文件，且无 Bing 地址可重新下载"
        )));
    }

    let url = build_image_url(bing_url, quality);
    match download_bytes(&url) {
        Ok(bytes) => {
            fs::write(&path, &bytes)?;
            db::upsert_local_file(
                conn,
                wallpaper_id,
                quality.as_str(),
                &path.to_string_lossy(),
                bytes.len() as u64,
            )?;
            Ok((path, true))
        }
        Err(e) if quality == Quality::Uhd => {
            let _ = e;
            ensure_image(
                conn,
                wallpaper_id,
                startdate,
                bing_url,
                Quality::P1080,
                save_dir,
            )
        }
        Err(e) => Err(e),
    }
}

/// 兼容旧调用：只关心路径
pub fn ensure_image_path(
    conn: &Connection,
    wallpaper_id: i64,
    startdate: &str,
    bing_url: &str,
    quality: Quality,
    save_dir: &Path,
) -> AppResult<PathBuf> {
    ensure_image(conn, wallpaper_id, startdate, bing_url, quality, save_dir).map(|(p, _)| p)
}
