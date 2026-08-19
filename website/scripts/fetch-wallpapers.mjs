import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outputDir = path.join(rootDir, "public", "wallpapers");
const dataFile = path.join(rootDir, "src", "data", "wallpapers.generated.json");

const BING_ARCHIVE = "https://www.bing.com/HPImageArchive.aspx";
const COUNT = 6;

function to1080(url) {
  return url.replace(/&w=\d+/, "&w=1920").replace(/&h=\d+/, "&h=1080");
}

async function fetchArchive(mkt) {
  const url = `${BING_ARCHIVE}?format=js&idx=0&n=${COUNT}&mkt=${encodeURIComponent(mkt)}`;
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) BingWallpaperProSite/0.1",
    },
  });

  if (!response.ok) {
    throw new Error(`Bing API failed (${mkt}): ${response.status}`);
  }

  const body = await response.json();
  return body.images ?? [];
}

async function downloadImage(url, filePath) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) BingWallpaperProSite/0.1",
    },
  });

  if (!response.ok) {
    throw new Error(`Download failed (${response.status}): ${url}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  await writeFile(filePath, buffer);
}

async function main() {
  await mkdir(outputDir, { recursive: true });

  const [zhImages, enImages] = await Promise.all([
    fetchArchive("zh-CN"),
    fetchArchive("en-US"),
  ]);

  if (zhImages.length === 0) {
    throw new Error("No wallpapers returned from Bing API");
  }

  const selected = zhImages.slice(0, COUNT);
  const manifest = [];

  for (const [index, image] of selected.entries()) {
    const id = `wallpaper-${String(index + 1).padStart(2, "0")}`;
    const fileName = `${id}.jpg`;
    const filePath = path.join(outputDir, fileName);
    const imageUrl = `https://www.bing.com${image.url}`;
    const enImage = enImages[index];

    console.log(`Downloading ${fileName} ...`);
    await downloadImage(to1080(imageUrl), filePath);

    manifest.push({
      id,
      file: `/wallpapers/${fileName}`,
      titleZh: image.title ?? "Bing 每日壁纸",
      titleEn: enImage?.title ?? image.title ?? "Bing Daily Wallpaper",
      copyright: image.copyright ? `© ${image.copyright}` : "© Microsoft Bing",
    });
  }

  await writeFile(dataFile, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`Saved ${manifest.length} wallpapers to public/wallpapers/`);
  console.log(`Manifest written to src/data/wallpapers.generated.json`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
