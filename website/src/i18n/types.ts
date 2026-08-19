export type Lang = "zh" | "en";

export interface WallpaperItem {
  id: string;
  file: string;
  titleZh: string;
  titleEn: string;
  copyright: string;
}

export interface Translations {
  meta: {
    title: string;
    description: string;
  };
  nav: {
    features: string;
    gallery: string;
    openSource: string;
    download: string;
    github: string;
  };
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    download: string;
    downloadFallback: string;
    viewGithub: string;
    wallpaperCredit: string;
  };
  features: {
    title: string;
    subtitle: string;
    items: Array<{
      title: string;
      description: string;
    }>;
  };
  gallery: {
    title: string;
    subtitle: string;
    credit: string;
  };
  openSource: {
    title: string;
    subtitle: string;
    stackTitle: string;
    stack: string[];
    repo: string;
    license: string;
  };
  footer: {
    tagline: string;
    copyright: string;
    wallpaperNotice: string;
  };
  langSwitch: {
    zh: string;
    en: string;
  };
  themeSwitch: {
    toLight: string;
    toDark: string;
  };
}
