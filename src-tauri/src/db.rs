use std::path::Path;

use chrono::Local;
use rusqlite::{params, Connection, OptionalExtension};

use crate::error::AppResult;
use crate::models::{BingImage, CleanupResult, StorageStats, WallpaperItem};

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
            source = 'bing',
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

/// include_local: 是否计入 source='local' 且无 bing 元数据的条目
fn source_filter_sql(include_local: bool) -> &'static str {
    if include_local {
        "1=1"
    } else {
        // 默认只展示来自 Bing 的记录（含已补全 bing_url 的）
        "(w.source = 'bing' OR (w.bing_url IS NOT NULL AND length(trim(w.bing_url)) > 0))"
    }
}

pub fn count_wallpapers(conn: &Connection, include_local: bool) -> AppResult<i64> {
    let sql = format!(
        "SELECT COUNT(*) FROM wallpapers w WHERE {}",
        source_filter_sql(include_local)
    );
    let n: i64 = conn.query_row(&sql, [], |r| r.get(0))?;
    Ok(n)
}

pub fn list_wallpapers(
    conn: &Connection,
    limit: u32,
    offset: u32,
    preferred_quality: &str,
    include_local: bool,
) -> AppResult<Vec<WallpaperItem>> {
    let sql = format!(
        r#"
        SELECT
            w.id,
            w.startdate,
            w.title,
            w.copyright,
            w.bing_url,
            w.source,
            (
                SELECT lf.file_path FROM local_files lf
                WHERE lf.wallpaper_id = w.id AND lf.quality = 'thumb'
                LIMIT 1
            ) AS thumb_path,
            (
                SELECT lf.file_path FROM local_files lf
                WHERE lf.wallpaper_id = w.id AND lf.quality = ?1
                LIMIT 1
            ) AS full_path,
            (
                SELECT COALESCE(SUM(lf.file_size), 0) FROM local_files lf
                WHERE lf.wallpaper_id = w.id
            ) AS file_size
        FROM wallpapers w
        WHERE {}
        ORDER BY w.startdate DESC
        LIMIT ?2 OFFSET ?3
        "#,
        source_filter_sql(include_local)
    );

    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(params![preferred_quality, limit, offset], |row| {
        Ok(WallpaperItem {
            id: row.get(0)?,
            startdate: row.get(1)?,
            title: row.get(2)?,
            copyright: row.get(3)?,
            bing_url: row.get(4)?,
            source: row.get(5)?,
            thumb_path: row.get(6)?,
            full_path: row.get(7)?,
            file_size: row.get(8)?,
        })
    })?;

    let mut items = Vec::new();
    for row in rows {
        items.push(row?);
    }
    Ok(items)
}

fn map_wallpaper_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<WallpaperItem> {
    Ok(WallpaperItem {
        id: row.get(0)?,
        startdate: row.get(1)?,
        title: row.get(2)?,
        copyright: row.get(3)?,
        bing_url: row.get(4)?,
        source: row.get(5)?,
        thumb_path: row.get(6)?,
        full_path: row.get(7)?,
        file_size: row.get(8)?,
    })
}

const WALLPAPER_SELECT: &str = r#"
        SELECT
            w.id,
            w.startdate,
            w.title,
            w.copyright,
            w.bing_url,
            w.source,
            (
                SELECT lf.file_path FROM local_files lf
                WHERE lf.wallpaper_id = w.id AND lf.quality = 'thumb'
                LIMIT 1
            ) AS thumb_path,
            (
                SELECT lf.file_path FROM local_files lf
                WHERE lf.wallpaper_id = w.id AND lf.quality = ?1
                LIMIT 1
            ) AS full_path,
            (
                SELECT COALESCE(SUM(lf.file_size), 0) FROM local_files lf
                WHERE lf.wallpaper_id = w.id
            ) AS file_size
        FROM wallpapers w
"#;

pub fn get_wallpaper(
    conn: &Connection,
    id: i64,
    preferred_quality: &str,
) -> AppResult<Option<WallpaperItem>> {
    let sql = format!("{WALLPAPER_SELECT} WHERE w.id = ?2");
    conn.query_row(&sql, params![preferred_quality, id], map_wallpaper_row)
        .optional()
        .map_err(Into::into)
}

pub fn get_latest(
    conn: &Connection,
    preferred_quality: &str,
) -> AppResult<Option<WallpaperItem>> {
    let sql = format!(
        "{WALLPAPER_SELECT}
        WHERE (w.source = 'bing' OR length(trim(w.bing_url)) > 0)
        ORDER BY w.startdate DESC
        LIMIT 1"
    );
    conn.query_row(&sql, params![preferred_quality], map_wallpaper_row)
        .optional()
        .map_err(Into::into)
}

pub fn get_id_by_startdate(conn: &Connection, startdate: &str) -> AppResult<Option<i64>> {
    conn.query_row(
        "SELECT id FROM wallpapers WHERE startdate = ?1",
        params![startdate],
        |r| r.get(0),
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

        let Some(rest) = name.strip_prefix("Bing_") else {
            continue;
        };
        let Some(stem) = rest
            .strip_suffix(".jpg")
            .or_else(|| rest.strip_suffix(".JPG"))
        else {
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

pub fn storage_stats(conn: &Connection, save_dir: &str) -> AppResult<StorageStats> {
    let wallpaper_count: i64 =
        conn.query_row("SELECT COUNT(*) FROM wallpapers", [], |r| r.get(0))?;
    let file_count: i64 =
        conn.query_row("SELECT COUNT(*) FROM local_files", [], |r| r.get(0))?;
    let total_bytes: i64 = conn
        .query_row(
            "SELECT COALESCE(SUM(file_size), 0) FROM local_files",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);

    Ok(StorageStats {
        wallpaper_count,
        file_count,
        total_bytes,
        save_directory: save_dir.to_string(),
    })
}

/// 删除 startdate 早于 cutoff（YYYYMMDD）的记录与对应文件。
pub fn cleanup_older_than(
    conn: &Connection,
    cutoff_yyyymmdd: &str,
    save_dir: &Path,
) -> AppResult<CleanupResult> {
    // 先收集要删的文件路径
    let mut paths: Vec<String> = Vec::new();
    {
        let mut stmt = conn.prepare(
            r#"
            SELECT lf.file_path
            FROM local_files lf
            INNER JOIN wallpapers w ON w.id = lf.wallpaper_id
            WHERE w.startdate < ?1
            "#,
        )?;
        let rows = stmt.query_map(params![cutoff_yyyymmdd], |r| r.get::<_, String>(0))?;
        for row in rows {
            if let Ok(p) = row {
                paths.push(p);
            }
        }
    }

    let mut freed = 0u64;
    let mut deleted_files = 0u32;
    for p in &paths {
        let path = Path::new(p);
        if path.exists() {
            if let Ok(meta) = std::fs::metadata(path) {
                freed += meta.len();
            }
            if std::fs::remove_file(path).is_ok() {
                deleted_files += 1;
            }
        }
    }

    // 删除拼接缓存（可重建）
    let stitch = save_dir.join("Bing_Dual_Stitched_Service.jpg");
    if stitch.exists() {
        if let Ok(meta) = std::fs::metadata(&stitch) {
            freed += meta.len();
        }
        if std::fs::remove_file(&stitch).is_ok() {
            deleted_files += 1;
        }
    }

    // 删除记录（CASCADE 清 local_files / apply_history）
    let deleted_records = conn.execute(
        "DELETE FROM wallpapers WHERE startdate < ?1",
        params![cutoff_yyyymmdd],
    )? as u32;

    // 清理目录中无数据库引用的孤儿 Bing_ 文件
    if save_dir.is_dir() {
        if let Ok(entries) = std::fs::read_dir(save_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                let name = match path.file_name().and_then(|s| s.to_str()) {
                    Some(n) => n.to_string(),
                    None => continue,
                };
                if !name.starts_with("Bing_") || name == "Bing_Dual_Stitched_Service.jpg" {
                    continue;
                }
                // 若路径不在 local_files 中则删除
                let path_str = path.to_string_lossy().to_string();
                let exists_in_db: i64 = conn
                    .query_row(
                        "SELECT COUNT(*) FROM local_files WHERE file_path = ?1",
                        params![path_str],
                        |r| r.get(0),
                    )
                    .unwrap_or(0);
                if exists_in_db == 0 && path.is_file() {
                    if let Ok(meta) = std::fs::metadata(&path) {
                        freed += meta.len();
                    }
                    if std::fs::remove_file(&path).is_ok() {
                        deleted_files += 1;
                    }
                }
            }
        }
    }

    Ok(CleanupResult {
        deleted_records,
        deleted_files,
        freed_bytes: freed,
        kept_days: 0, // filled by caller
    })
}
