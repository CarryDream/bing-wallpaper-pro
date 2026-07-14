import { Button, Spinner } from "@heroui/react";
import { useCallback, useEffect, useState } from "react";
import {
  ensurePreview,
  fileToSrc,
  formatDate,
  listHistory,
  prefetchThumbs,
  setWallpaper,
} from "../api";
import type { ApplyMode, WallpaperItem } from "../types";

interface Props {
  refreshToken: number;
  onApplied: (msg: string) => void;
  onError: (msg: string) => void;
}

function Thumb({ item }: { item: WallpaperItem }) {
  const [src, setSrc] = useState<string | undefined>(
    fileToSrc(item.thumbPath),
  );

  useEffect(() => {
    let cancelled = false;
    if (src) return;
    (async () => {
      try {
        const path = await ensurePreview(item.id, "thumb");
        if (!cancelled) setSrc(fileToSrc(path));
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [item.id, src]);

  return (
    <div className="h-[54px] w-[96px] shrink-0 overflow-hidden rounded-md bg-slate-100">
      {src ? (
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <div className="flex h-full items-center justify-center text-[10px] text-slate-400">
          …
        </div>
      )}
    </div>
  );
}

export function HistoryPanel({ refreshToken, onApplied, onError }: Props) {
  const [items, setItems] = useState<WallpaperItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listHistory();
      setItems(page.items);
      setTotal(page.total);
      void prefetchThumbs(page.items.length);
    } catch (e) {
      onError(String(e));
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    void load();
  }, [load, refreshToken]);

  const apply = async (item: WallpaperItem, mode: ApplyMode) => {
    setBusyId(item.id);
    try {
      const result = await setWallpaper(item.id, mode);
      const modeText =
        mode === "left" ? "左屏" : mode === "right" ? "右屏" : "全屏";
      onApplied(`${modeText}：${result.title}`);
    } catch (e) {
      onError(String(e));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="panel-empty">
        <Spinner size="sm" />
        <span>加载历史…</span>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="panel-empty flex-col">
        <span>本地暂无历史</span>
        <span className="text-[11px] text-slate-400">
          每天同步后会自动积累
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2 px-0.5">
        <h2 className="text-[13px] font-semibold text-slate-900">历史图库</h2>
        <span className="text-[11px] text-slate-500">
          {items.length}/{total}
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        {items.map((item) => (
          <div key={item.id} className="history-row">
            <Thumb item={item} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12.5px] font-medium leading-snug text-slate-900">
                {item.title}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-slate-500">
                {formatDate(item.startdate)}
                {item.copyright
                  ? ` · ${item.copyright.split("(")[0].trim().slice(0, 28)}`
                  : ""}
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button
                size="sm"
                variant="secondary"
                isPending={busyId === item.id}
                onPress={() => apply(item, "left")}
                className="h-7 min-w-0 px-2 text-[11px]"
              >
                左
              </Button>
              <Button
                size="sm"
                variant="secondary"
                isPending={busyId === item.id}
                onPress={() => apply(item, "right")}
                className="h-7 min-w-0 px-2 text-[11px]"
              >
                右
              </Button>
              <Button
                size="sm"
                isPending={busyId === item.id}
                onPress={() => apply(item, "both")}
                className="h-7 min-w-0 px-2 text-[11px]"
              >
                全
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
