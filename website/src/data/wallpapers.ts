import generated from "./wallpapers.generated.json";
import type { WallpaperItem } from "../i18n/types";

export const wallpapers = generated as WallpaperItem[];

export const heroWallpapers = wallpapers.slice(0, 4);
