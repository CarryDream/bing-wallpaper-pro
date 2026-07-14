export interface AppSettings {
  saveDirectory: string;
  autoCheckInterval: number;
  imageQuality: "UHD" | "1080P" | string;
  defaultMode: string;
  showNotifications: boolean;
  downloadHistoryDays: number;
  /** 是否扫描/展示仅来自本地目录的条目 */
  showLocalDirectory: boolean;
  /** 同步时下载缩略图与配置质量到本地 */
  autoDownloadOnSync: boolean;
  /** 清理时保留最近 N 天 */
  cleanupKeepDays: number;
}

export interface WallpaperItem {
  id: number;
  startdate: string;
  title: string;
  copyright?: string | null;
  bingUrl: string;
  source: string;
  thumbPath?: string | null;
  fullPath?: string | null;
  fileSize?: number | null;
}

export interface HistoryPage {
  items: WallpaperItem[];
  total: number;
}

export interface SetWallpaperResult {
  mode: string;
  appliedPath: string;
  title: string;
}

export interface SyncResult {
  upserted: number;
  downloaded: number;
  localImported: number;
}

export interface StorageStats {
  wallpaperCount: number;
  fileCount: number;
  totalBytes: number;
  saveDirectory: string;
}

export interface CleanupResult {
  deletedRecords: number;
  deletedFiles: number;
  freedBytes: number;
  keptDays: number;
}

export type ApplyMode = "left" | "right" | "both";
