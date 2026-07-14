import { Button, Spinner, toast } from "@heroui/react";
import { useEffect, useState } from "react";
import {
  ensurePreview,
  fileToSrc,
  formatDate,
  getToday,
  setWallpaper,
} from "../api";
import type { WallpaperItem } from "../types";

interface Props {
  refreshToken: number;
  onApplied: (msg: string) => void;
  onError: (msg: string) => void;
}

export function TodayPanel({ refreshToken, onApplied, onError }: Props) {
  const [item, setItem] = useState<WallpaperItem | null>(null);
  const [preview, setPreview] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const today = await getToday();
        if (cancelled) return;
        setItem(today);
        if (today) {
          const path = await ensurePreview(today.id, "preview");
          if (!cancelled) setPreview(fileToSrc(path));
        }
      } catch (e) {
        onError(String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshToken, onError]);

  const applyToday = async () => {
    if (!item || applying) return;
    setApplying(true);
    const loadingId = toast("正在设置壁纸…", {
      isLoading: true,
      timeout: 0,
    });
    try {
      const result = await setWallpaper(item.id, "both");
      toast.close(loadingId);
      const msg = `已设为壁纸：${result.title}`;
      toast.success(msg);
      onApplied(msg);
    } catch (e) {
      toast.close(loadingId);
      onError(String(e));
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="panel-empty">
        <Spinner size="sm" />
        <span>加载中…</span>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="panel-empty">
        <span>暂无数据，请稍候或检查网络</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative overflow-hidden rounded-xl border border-black/5 bg-slate-900 shadow-sm">
        <div className="aspect-[16/9] w-full">
          {preview ? (
            <img
              src={preview}
              alt={item.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-white/50">
              <Spinner color="current" size="sm" />
            </div>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3 pb-3 pt-10">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0 text-white">
              <h2 className="truncate text-[14px] font-semibold leading-snug">
                {item.title}
              </h2>
              <p className="mt-0.5 truncate text-[11px] text-white/75">
                {formatDate(item.startdate)}
                {item.copyright
                  ? ` · ${item.copyright.split("(")[0].trim().slice(0, 36)}`
                  : ""}
              </p>
            </div>
            <Button
              size="sm"
              isPending={applying}
              isDisabled={applying}
              onPress={applyToday}
              className="h-8 shrink-0 px-3 text-[12px]"
            >
              {({ isPending }) => (
                <>
                  {isPending ? <Spinner color="current" size="sm" /> : null}
                  {isPending ? "设置中…" : "设为壁纸"}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
