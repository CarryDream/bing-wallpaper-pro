# Bing 壁纸 Pro (Rust + Tauri + HeroUI)

用 Rust / Tauri 2 复刻原 Python 版 Bing 每日壁纸工具，历史数据持久化到 SQLite。

## 功能

- 从 Bing 同步最近约 7 天壁纸元数据
- SQLite 本地图库长期积累（突破 API 7 天展示限制）
- 今日推荐预览与一键设壁纸
- 历史列表：左屏 / 右屏 / 全屏
- UHD / 1080P 质量，UHD 失败自动降级
- 双屏拼接
- 托盘驻留、定时检查、开机自启
- 前端：HeroUI v3 + Tailwind CSS v4

## 开发

前置：Node 20+、Rust、Windows 10/11

```bash
cd bing-wallpaper-pro
npm install
npm run tauri dev
```

## 打包

```bash
npm run tauri build
```

产物：

- NSIS：`src-tauri/target/release/bundle/nsis/*-setup.exe`
- MSI：`src-tauri/target/release/bundle/msi/*.msi`

## GitHub Actions

| Workflow | 触发 | 作用 |
|----------|------|------|
| **CI** (`.github/workflows/ci.yml`) | push / PR 到 `main`、`master` | 前端 typecheck + build；Linux/Windows `cargo check` + clippy；Windows release 二进制冒烟 |
| **Release** (`.github/workflows/release.yml`) | 推送 `v*` tag，或手动 `workflow_dispatch` | 打 Windows NSIS/MSI，创建 **Draft Release** 并上传安装包 |

发版示例：

```bash
# 1. 改版本（package.json / tauri.conf.json / Cargo.toml 可手动对齐）
git tag v0.1.1
git push origin v0.1.1

# 2. 在 GitHub Actions 查看 Release workflow
# 3. 打开 Draft Release，确认后 Publish
```

也可在 Actions 页手动运行 **Release**，填写 tag（如 `v0.1.1`）。

## Logo

- 矢量源：`src/assets/logo.svg`
- 位图源：`src/assets/logo.png` / 根目录 `app-icon.png`
- 重新生成 PNG：`python scripts/gen_logo_png.py`
- 同步 Tauri 图标：`npm run tauri icon app-icon.png`

## Git

```bash
git status
git add .
git commit -m "your message"
```

## 数据位置

| 内容 | 路径 |
|------|------|
| SQLite | `%APPDATA%/BingWallpaperPro/wallpapers.db` |
| 设置 JSON | `%APPDATA%/BingWallpaperPro/settings.json` |
| 图片默认 | `%USERPROFILE%/Pictures/BingWallpapers` |

## 项目结构

```
bing-wallpaper-pro/
├── src/                 # React + HeroUI 前端
├── website/             # 产品介绍页 (HeroUI v2, Cloudflare Pages)
├── src-tauri/src/       # Rust 后端
│   ├── bing.rs          # Bing API
│   ├── db.rs            # SQLite
│   ├── download.rs      # 下载与缓存
│   ├── image_ops.rs     # 双屏拼接
│   ├── wallpaper.rs     # Windows 设壁纸
│   └── commands.rs      # Tauri 命令
└── package.json
```

## 介绍页 (website/)

独立 Vite 项目,用于产品官网介绍页,部署到 [Cloudflare Pages](https://pages.cloudflare.com/)。

### 本地开发

```bash
cd website
npm install
npm run dev
```

### 拉取 Bing 壁纸素材

构建前可更新页面背景与图库素材:

```bash
cd website
npm run fetch-wallpapers
```

脚本会从 Bing API 下载 6 张 1080P 壁纸到 `website/public/wallpapers/`,并生成 `src/data/wallpapers.generated.json`。

### 构建

```bash
cd website
npm run build
```

产物输出到 `website/dist/`。

### Cloudflare Pages 部署

1. 在 Cloudflare Dashboard 创建 Pages 项目,连接 GitHub 仓库 [CarryDream/bing-wallpaper-pro](https://github.com/CarryDream/bing-wallpaper-pro)
2. 构建设置:
   - **Root directory**: `website`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. 推送 `master` 分支后自动部署

壁纸素材已提交到仓库,日常部署无需额外运行 `fetch-wallpapers`。需要更新展示图时再本地运行脚本并提交变更。

