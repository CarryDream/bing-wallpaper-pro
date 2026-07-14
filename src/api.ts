import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import type {
  AppSettings,
  ApplyMode,
  CleanupResult,
  HistoryPage,
  SetWallpaperResult,
  StorageStats,
  SyncResult,
  WallpaperItem,
} from "./types";

export async function getSettings(): Promise<AppSettings> {
  return invoke("get_settings");
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  return invoke("save_settings", { settings });
}

export async function syncBing(): Promise<SyncResult> {
  return invoke("sync_bing");
}

export async function listHistory(
  limit?: number,
  offset?: number,
): Promise<HistoryPage> {
  return invoke("list_history", { limit, offset });
}

export async function getToday(): Promise<WallpaperItem | null> {
  return invoke("get_today");
}

export async function ensurePreview(
  id: number,
  kind: "thumb" | "preview" | "full" = "preview",
): Promise<string> {
  return invoke("ensure_preview", { id, kind });
}

export async function setWallpaper(
  id: number,
  mode: ApplyMode,
): Promise<SetWallpaperResult> {
  return invoke("set_wallpaper", { id, mode });
}

export async function checkUpdateSilent(): Promise<SetWallpaperResult | null> {
  return invoke("check_update_silent");
}

export async function prefetchThumbs(limit?: number): Promise<number> {
  return invoke("prefetch_thumbs", { limit });
}

export async function getStorageStats(): Promise<StorageStats> {
  return invoke("get_storage_stats");
}

export async function cleanupStorage(
  keepDays?: number,
): Promise<CleanupResult> {
  return invoke("cleanup_storage", { keepDays });
}

export function fileToSrc(path?: string | null): string | undefined {
  if (!path) return undefined;
  try {
    return convertFileSrc(path);
  } catch {
    return undefined;
  }
}

export function formatDate(startdate: string): string {
  if (/^\d{8}$/.test(startdate)) {
    return `${startdate.slice(0, 4)}-${startdate.slice(4, 6)}-${startdate.slice(6, 8)}`;
  }
  return startdate;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
