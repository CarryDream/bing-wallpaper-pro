import type { Translations } from "./types";

const en: Translations = {
  meta: {
    title: "Bing Wallpaper Pro | Daily Bing Wallpaper for Windows",
    description:
      "Bing Wallpaper Pro is an open-source Windows desktop app that syncs Bing daily wallpapers, builds a local SQLite gallery, and supports dual-monitor spanning with UHD fallback.",
  },
  nav: {
    features: "Features",
    gallery: "Gallery",
    openSource: "Open Source",
    download: "Download",
    github: "GitHub",
  },
  hero: {
    badge: "Open Source · Windows · Rust + Tauri",
    title: "Keep Bing daily wallpapers on your desktop",
    subtitle:
      "Sync Bing metadata automatically, accumulate a local SQLite gallery, set wallpapers in one click, span dual monitors, and fall back from UHD gracefully.",
    download: "Download for Windows",
    downloadFallback: "Go to Releases",
    viewGithub: "View Source",
    wallpaperCredit: "Wallpaper credit",
  },
  features: {
    title: "Built for desktop wallpapers",
    subtitle:
      "From sync and cache to apply, every detail is tuned for the Windows desktop workflow.",
    items: [
      {
        title: "Bing Sync",
        description:
          "Pull the latest ~7 days of wallpaper metadata and keep the gallery fresh on startup and scheduled checks.",
      },
      {
        title: "SQLite Gallery",
        description:
          "Break through Bing API display limits and keep historical wallpapers available anytime.",
      },
      {
        title: "Dual Monitor Span",
        description:
          "Support left, right, and full-screen modes so dual-monitor setups look seamless.",
      },
      {
        title: "Smart UHD Fallback",
        description:
          "Prefer UHD originals and automatically downgrade to 1080P when needed for reliability.",
      },
      {
        title: "Tray Resident",
        description:
          "Run quietly in the background with scheduled checks that do not interrupt your workflow.",
      },
      {
        title: "Autostart",
        description:
          "Optional boot launch so a fresh Bing wallpaper can greet you every day.",
      },
    ],
  },
  gallery: {
    title: "One image a day, worth keeping",
    subtitle:
      "Backgrounds and gallery previews come from Bing daily wallpapers. The product is the wallpaper; the page is the wallpaper.",
    credit: "Images © Bing / respective photographers",
  },
  openSource: {
    title: "Open, transparent, trustworthy",
    subtitle:
      "Full source code lives on GitHub. Stars, issues, and PRs are welcome. Windows installers are built by GitHub Actions.",
    stackTitle: "Tech Stack",
    stack: [
      "Rust + Tauri 2",
      "React 19 + HeroUI v3",
      "Tailwind CSS v4",
      "SQLite",
      "Windows API",
    ],
    repo: "GitHub Repository",
    license: "MIT License",
  },
  footer: {
    tagline: "Bing Wallpaper Pro",
    copyright: "© {year} CarryDream. Open-source project for learning and sharing.",
    wallpaperNotice:
      "Wallpapers shown on this page are © Microsoft Bing and the respective photographers.",
  },
  langSwitch: {
    zh: "中文",
    en: "EN",
  },
  themeSwitch: {
    toLight: "Switch to light mode",
    toDark: "Switch to dark mode",
  },
};

export default en;
