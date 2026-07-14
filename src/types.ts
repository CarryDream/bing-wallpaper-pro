export interface AppSettings {
  saveDirectory: string;
  autoCheckInterval: number;
  imageQuality: "UHD" | "1080P" | string;
  defaultMode: string;
  showNotifications: boolean;
  downloadHistoryDays: number;
}

export interface WallpaperItem {
  id: number;
  startdate: string;
  title: string;
  copyright?: string | null;
  bingUrl: string;
  thumbPath?: string | null;
  fullPath?: string | null;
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

export type ApplyMode = "left" | "right" | "both";
