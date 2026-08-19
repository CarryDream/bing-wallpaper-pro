const GITHUB_REPO = "CarryDream/bing-wallpaper-pro";
const RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases/latest`;
const API_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;

export interface LatestRelease {
  tagName: string;
  downloadUrl: string | null;
  htmlUrl: string;
}

export async function fetchLatestRelease(): Promise<LatestRelease> {
  const response = await fetch(API_URL, {
    headers: { Accept: "application/vnd.github+json" },
  });

  if (!response.ok) {
    throw new Error(`GitHub API ${response.status}`);
  }

  const data = (await response.json()) as {
    tag_name: string;
    html_url: string;
    assets: Array<{ browser_download_url: string; name: string }>;
  };

  const preferred =
    data.assets.find((asset) => asset.name.endsWith("-setup.exe")) ??
    data.assets.find((asset) => asset.name.endsWith(".msi")) ??
    data.assets[0];

  return {
    tagName: data.tag_name,
    downloadUrl: preferred?.browser_download_url ?? null,
    htmlUrl: data.html_url,
  };
}

export { GITHUB_REPO, RELEASES_URL };
