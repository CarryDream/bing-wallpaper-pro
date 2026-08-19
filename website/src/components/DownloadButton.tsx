import { Button } from "@heroui/react";
import { useEffect, useState } from "react";
import { fetchLatestRelease, RELEASES_URL } from "../lib/github";
import { useLang } from "../i18n/LangContext";

interface DownloadButtonProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  showVersion?: boolean;
}

export default function DownloadButton({
  size = "lg",
  className = "",
  showVersion = true,
}: DownloadButtonProps) {
  const { t } = useLang();
  const [downloadUrl, setDownloadUrl] = useState(RELEASES_URL);
  const [version, setVersion] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchLatestRelease()
      .then((release) => {
        if (cancelled) return;
        setDownloadUrl(release.downloadUrl ?? release.htmlUrl);
        setVersion(release.tagName);
      })
      .catch(() => {
        if (cancelled) return;
        setDownloadUrl(RELEASES_URL);
        setVersion(null);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const label = loaded && !version ? t.hero.downloadFallback : t.hero.download;
  const versionSuffix = showVersion && version ? ` ${version}` : "";

  return (
    <Button
      as="a"
      href={downloadUrl}
      target="_blank"
      rel="noopener noreferrer"
      color="primary"
      size={size}
      className={`font-semibold ${className}`}
    >
      {label}
      {versionSuffix}
    </Button>
  );
}
