use std::path::Path;

use chrono::Local;
use rusqlite::{params, Connection, OptionalExtension};

use crate::error::AppResult;
use crate::models::{BingImage, WallpaperItem};

pub fn open_db(db_path: &Path) -> AppResult<Connection> {
    if let Some(parent) = db_path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let conn = Connection::open(db_path)?;
    conn.execute_batch(
        r#"
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS wallpapers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            startdate TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            copyright TEXT,
            bing_url TEXT NOT NULL,
            source TEXT NOT NULL DEFAULT 'bing',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS local_files (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            wallpaper_id INTEGER NOT NULL REFERENCES wallpapers(id) ON DELETE CASCADE,
            quality TEXT NOT NULL,
            file_path TEXT NOT NULL,
            file_size INTEGER,
            downloaded_at TEXT NOT NULL,
            UNIQUE(wallpaper_id, quality)
        );
        CREATE TABLE IF NOT EXISTS apply_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            wallpaper_id INTEGER NOT NULL REFERENCES wallpapers(id) ON DELETE CASCADE,
            mode TEXT NOT NULL,
            applied_path TEXT NOT NULL,
            applied_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_wallpapers_startdate ON wallpapers(startdate DESC);
        "#,
    )?;
    Ok(conn)
}

pub fn upsert_bing_images(conn: &Connection, images: &[BingImage]) -> AppResult<usize> {
    let now = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let mut count = 0usize;
    let mut stmt = conn.prepare(
        r#"
        INSERT INTO wallpapers (startdate, title, copyright, bing_url, source, created_at, updated_at)
        VALUES (?1, ?2, ?3, ?4, 'bing', ?5, ?5)
        ON CONFLICT(startdate) DO UPDATE SET
            title = excluded.title,
            copyright = excluded.copyright,
            bing_url = excluded.bing_url,
            updated_at = excluded.updated_at
        "#,
    )?;

    for img in images {
        if img.startdate.trim().is_empty() || img.url.trim().is_empty() {
            continue;
        }
        let title = img
            .title
            .clone()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| img.startdate.clone());
        stmt.execute(params![
            img.startdate,
            title,
            img.copyright,
            img.url,
            now
        ])?;
        count += 1;
    }
    Ok(count)
}

pub fn count_wallpapers(conn: &Connection) -> AppResult<i64> {
    let n: i64 = conn.query_row("SELECT COUNT(*) FROM wallpapers", [], |r| r.get(0))?;
    Ok(n)
}

pub fn list_wallpapers(
    conn: &Connection,
    limit: u32,
    offset: u32,
    preferred_quality: &str,
) -> AppResult<Vec<WallpaperItem>> {
    let mut stmt = conn.prepare(
        r#"
        SELECT
            w.id,
            w.startdate,
            w.title,
            w.copyright,
            w.bing_url,
            (
                SELECT lf.file_path FROM local_files lf
                WHERE lf.wallpaper_id = w.id AND lf.quality = 'thumb'
                LIMIT 1
            ) AS thumb_path,
            (
                SELECT lf.file_path FROM local_files lf
                WHERE lf.wallpaper_id = w.id AND lf.quality = ?1
                LIMIT 1
            ) AS full_path
        FROM wallpapers w
        ORDER BY w.startdate DESC
        LIMIT ?2 OFFSET ?3
        "#,
    )?;

    let rows = stmt.query_map(params![preferred_quality, limit, offset], |row| {
        Ok(WallpaperItem {
            id: row.get(0)?,
            startdate: row.get(1)?,
            title: row.get(2)?,
            copyright: row.get(3)?,
            bing_url: row.get(4)?,
            thumb_path: row.get(5)?,
            full_path: row.get(6)?,
        })
    })?;

    let mut items = Vec::new();
    for row in rows {
        items.push(row?);
    }
    Ok(items)
}

pub fn get_wallpaper(conn: &Connection, id: i64, preferred_quality: &str) -> AppResult<Option<WallpaperItem>> {
    conn.query_row(
        r#"
        SELECT
            w.id,
            w.startdate,
            w.title,
            w.copyright,
            w.bing_url,
            (
                SELECT lf.file_path FROM local_files lf
                WHERE lf.wallpaper_id = w.id AND lf.quality = 'thumb'
                LIMIT 1
            ) AS thumb_path,
            (
                SELECT lf.file_path FROM local_files lf
                WHERE lf.wallpaper_id = w.id AND lf.quality = ?1
                LIMIT 1
            ) AS full_path
        FROM wallpapers w
        WHERE w.id = ?2
        "#,
        params![preferred_quality, id],
        |row| {
            Ok(WallpaperItem {
                id: row.get(0)?,
                startdate: row.get(1)?,
                title: row.get(2)?,
                copyright: row.get(3)?,
                bing_url: row.get(4)?,
                thumb_path: row.get(5)?,
                full_path: row.get(6)?,
            })
        },
    )
    .optional()
    .map_err(Into::into)
}

pub fn get_latest(conn: &Connection, preferred_quality: &str) -> AppResult<Option<WallpaperItem>> {
    conn.query_row(
        r#"
        SELECT
            w.id,
            w.startdate,
            w.title,
            w.copyright,
            w.bing_url,
            (
                SELECT lf.file_path FROM local_files lf
                WHERE lf.wallpaper_id = w.id AND lf.quality = 'thumb'
                LIMIT 1
            ) AS thumb_path,
            (
                SELECT lf.file_path FROM local_files lf
                WHERE lf.wallpaper_id = w.id AND lf.quality = ?1
                LIMIT 1
            ) AS full_path
        FROM wallpapers w
        ORDER BY w.startdate DESC
        LIMIT 1
        "#,
        params![preferred_quality],
        |row| {
            Ok(WallpaperItem {
                id: row.get(0)?,
                startdate: row.get(1)?,
                title: row.get(2)?,
                copyright: row.get(3)?,
                bing_url: row.get(4)?,
                thumb_path: row.get(5)?,
                full_path: row.get(6)?,
            })
        },
    )
    .optional()
    .map_err(Into::into)
}

pub fn get_local_file(
    conn: &Connection,
    wallpaper_id: i64,
    quality: &str,
) -> AppResult<Option<String>> {
    conn.query_row(
        "SELECT file_path FROM local_files WHERE wallpaper_id = ?1 AND quality = ?2",
        params![wallpaper_id, quality],
        |row| row.get(0),
    )
    .optional()
    .map_err(Into::into)
}

pub fn upsert_local_file(
    conn: &Connection,
    wallpaper_id: i64,
    quality: &str,
    file_path: &str,
    file_size: u64,
) -> AppResult<()> {
    let now = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    conn.execute(
        r#"
        INSERT INTO local_files (wallpaper_id, quality, file_path, file_size, downloaded_at)
        VALUES (?1, ?2, ?3, ?4, ?5)
        ON CONFLICT(wallpaper_id, quality) DO UPDATE SET
            file_path = excluded.file_path,
            file_size = excluded.file_size,
            downloaded_at = excluded.downloaded_at
        "#,
        params![wallpaper_id, quality, file_path, file_size as i64, now],
    )?;
    Ok(())
}

pub fn record_apply(
    conn: &Connection,
    wallpaper_id: i64,
    mode: &str,
    applied_path: &str,
) -> AppResult<()> {
    let now = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    conn.execute(
        "INSERT INTO apply_history (wallpaper_id, mode, applied_path, applied_at) VALUES (?1, ?2, ?3, ?4)",
        params![wallpaper_id, mode, applied_path, now],
    )?;
    Ok(())
}

/// 扫描保存目录中的 Bing_YYYYMMDD_*.jpg，把本地已有图片补进图库。
/// 适合从旧版 Python 工具迁移，或长期缓存目录。
pub fn import_local_directory(conn: &Connection, save_dir: &Path) -> AppResult<usize> {
    if !save_dir.is_dir() {
        return Ok(0);
    }

    let now = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let mut added = 0usize;

    let entries = match std::fs::read_dir(save_dir) {
        Ok(e) => e,
        Err(_) => return Ok(0),
    };

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let name = match path.file_name().and_then(|s| s.to_str()) {
            Some(n) => n,
            None => continue,
        };

        // Bing_20260714_UHD.jpg / _1080P.jpg / _thumb.jpg
        let Some(rest) = name.strip_prefix("Bing_") else {
            continue;
        };
        let Some(stem) = rest.strip_suffix(".jpg").or_else(|| rest.strip_suffix(".JPG")) else {
            continue;
        };
        let (date, quality) = if let Some(d) = stem.strip_suffix("_UHD") {
            (d, "UHD")
        } else if let Some(d) = stem.strip_suffix("_1080P") {
            (d, "1080P")
        } else if let Some(d) = stem.strip_suffix("_thumb") {
            (d, "thumb")
        } else {
            continue;
        };

        if date.len() != 8 || !date.chars().all(|c| c.is_ascii_digit()) {
            continue;
        }

        // ensure wallpaper row
        conn.execute(
            r#"
            INSERT INTO wallpapers (startdate, title, copyright, bing_url, source, created_at, updated_at)
            VALUES (?1, ?2, NULL, '', 'local', ?3, ?3)
            ON CONFLICT(startdate) DO NOTHING
            "#,
            params![date, format!("本地壁纸 {date}"), now],
        )?;

        let wallpaper_id: i64 = conn.query_row(
            "SELECT id FROM wallpapers WHERE startdate = ?1",
            params![date],
            |r| r.get(0),
        )?;

        let size = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
        let path_str = path.to_string_lossy().to_string();
        let changed = conn.execute(
            r#"
            INSERT INTO local_files (wallpaper_id, quality, file_path, file_size, downloaded_at)
            VALUES (?1, ?2, ?3, ?4, ?5)
            ON CONFLICT(wallpaper_id, quality) DO UPDATE SET
                file_path = excluded.file_path,
                file_size = excluded.file_size,
                downloaded_at = excluded.downloaded_at
            "#,
            params![wallpaper_id, quality, path_str, size as i64, now],
        )?;
        if changed > 0 {
            added += 1;
        }
    }

    Ok(added)
}
