import type { Translations } from "./types";

const zh: Translations = {
  meta: {
    title: "Bing 壁纸 Pro | 每日 Bing 壁纸桌面工具",
    description:
      "Bing 壁纸 Pro 是一款开源 Windows 桌面工具,自动同步 Bing 每日壁纸,本地 SQLite 图库长期积累,支持双屏拼接与 UHD 下载。",
  },
  nav: {
    features: "功能",
    gallery: "图库",
    openSource: "开源",
    download: "下载",
    github: "GitHub",
  },
  hero: {
    badge: "开源 · Windows · Rust + Tauri",
    title: "把 Bing 每日壁纸,留在你的桌面",
    subtitle:
      "自动同步 Bing 壁纸元数据,SQLite 本地图库长期积累,一键设壁纸,双屏拼接,UHD 失败自动降级。",
    download: "下载 Windows 版",
    downloadFallback: "前往 Releases",
    viewGithub: "查看源码",
    wallpaperCredit: "壁纸版权",
  },
  features: {
    title: "为桌面壁纸而生",
    subtitle: "从同步、缓存到设壁纸,每个细节都为 Windows 桌面场景优化。",
    items: [
      {
        title: "Bing 同步",
        description: "自动拉取最近约 7 天壁纸元数据,启动与定时检查保持图库新鲜。",
      },
      {
        title: "SQLite 图库",
        description: "突破 Bing API 展示限制,历史壁纸长期积累,随时回看与复用。",
      },
      {
        title: "双屏拼接",
        description: "支持左屏、右屏与全屏模式,双显示器用户也能一键铺满。",
      },
      {
        title: "UHD 智能降级",
        description: "优先下载 UHD 原图,失败时自动降级 1080P,稳定可用优先。",
      },
      {
        title: "托盘驻留",
        description: "后台静默运行,定时检查新壁纸,不打扰日常工作流。",
      },
      {
        title: "开机自启",
        description: "可选开机启动,每天打开电脑就能遇见新的 Bing 壁纸。",
      },
    ],
  },
  gallery: {
    title: "每日一图,值得收藏",
    subtitle: "页面背景与图库均来自 Bing 每日壁纸,产品即壁纸,页面即壁纸。",
    credit: "版权归 Bing / 摄影师所有",
  },
  openSource: {
    title: "开源,透明,可信赖",
    subtitle:
      "完整源码托管在 GitHub,欢迎 Star、Issue 与 PR。Windows 安装包由 GitHub Actions 自动构建。",
    stackTitle: "技术栈",
    stack: [
      "Rust + Tauri 2",
      "React 19 + HeroUI v3",
      "Tailwind CSS v4",
      "SQLite",
      "Windows API",
    ],
    repo: "GitHub 仓库",
    license: "MIT License",
  },
  footer: {
    tagline: "Bing 壁纸 Pro",
    copyright: "© {year} CarryDream. 开源项目,仅供学习与交流。",
    wallpaperNotice: "页面展示壁纸版权归 Microsoft Bing 及相应摄影师所有。",
  },
  langSwitch: {
    zh: "中文",
    en: "EN",
  },
  themeSwitch: {
    toLight: "切换到浅色模式",
    toDark: "切换到深色模式",
  },
};

export default zh;
