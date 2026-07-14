import { Button, Spinner } from "@heroui/react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ensurePreview,
  fileToSrc,
  formatDate,
  listHistory,
  prefetchThumbs,
  setWallpaper,
} from "../api";
import type { ApplyMode, WallpaperItem } from "../types";
import { useCompactToast } from "./CompactToast";

interface Props {
  refreshToken: number;
  onError: (msg: string) => void;
}

const PAGE_SIZE = 30;

function Thumb({
  item,
  onOpen,
}: {
  item: WallpaperItem;
  onOpen: (item: WallpaperItem) => void;
}) {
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
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="h-[54px] w-[96px] shrink-0 cursor-zoom-in overflow-hidden rounded-md border-0 bg-slate-100 p-0"
      title="点击查看大图"
    >
      {src ? (
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover transition-transform duration-150 hover:scale-105"
          loading="lazy"
        />
      ) : (
        <div className="flex h-full items-center justify-center text-[10px] text-slate-400">
          …
        </div>
      )}
    </button>
  );
}

function Lightbox({
  items,
  index,
  open,
  busyId,
  busyMode,
  onClose,
  onIndexChange,
  onApply,
  onError,
}: {
  items: WallpaperItem[];
  index: number;
  open: boolean;
  busyId: number | null;
  busyMode: ApplyMode | null;
  onClose: () => void;
  onIndexChange: (i: number) => void;
  onApply: (item: WallpaperItem, mode: ApplyMode) => void;
  onError: (msg: string) => void;
}) {
  const item = items[index] ?? null;
  const [src, setSrc] = useState<string>();
  const [loading, setLoading] = useState(false);
  const cacheRef = useRef<Map<number, string>>(new Map());
  const loadSeq = useRef(0);

  const loadImage = useCallback(
    async (target: WallpaperItem) => {
      const cached = cacheRef.current.get(target.id);
      if (cached) {
        setSrc(cached);
        setLoading(false);
        return;
      }
      const seq = ++loadSeq.current;
      setLoading(true);
      setSrc(undefined);
      try {
        const path = await ensurePreview(target.id, "preview");
        const url = fileToSrc(path);
        if (url) cacheRef.current.set(target.id, url);
        if (seq === loadSeq.current) setSrc(url);
      } catch (e) {
        if (seq === loadSeq.current) onError(String(e));
      } finally {
        if (seq === loadSeq.current) setLoading(false);
      }
    },
    [onError],
  );

  useEffect(() => {
    if (!open || !item) return;
    void loadImage(item);
  }, [open, item, loadImage]);

  // Prefetch neighbors
  useEffect(() => {
    if (!open) return;
    const neighbors = [items[index - 1], items[index + 1]].filter(Boolean) as WallpaperItem[];
    for (const n of neighbors) {
      if (cacheRef.current.has(n.id)) continue;
      void ensurePreview(n.id, "preview")
        .then((path) => {
          const url = fileToSrc(path);
          if (url) cacheRef.current.set(n.id, url);
        })
        .catch(() => {});
    }
  }, [open, index, items]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (index > 0) onIndexChange(index - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (index < items.length - 1) onIndexChange(index + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, index, items.length, onClose, onIndexChange]);

  if (!open || !item) return null;

  const canPrev = index > 0;
  const canNext = index < items.length - 1;

  return (
    <div
      className="lightbox-root"
      role="dialog"
      aria-modal="true"
      aria-label="壁纸预览"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lightbox-top">
        <div className="lightbox-meta">
          <h3>{item.title}</h3>
          <p>
            {formatDate(item.startdate)}
            {item.source === "local" ? " · 本地" : " · Bing"}
            {item.copyright
              ? ` · ${item.copyright.split("(")[0].trim().slice(0, 42)}`
              : ""}
          </p>
        </div>
        <button
          type="button"
          className="lightbox-close"
          aria-label="关闭"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div className="lightbox-stage">
        <button
          type="button"
          className="lightbox-nav prev"
          disabled={!canPrev}
          aria-label="上一张"
          onClick={() => canPrev && onIndexChange(index - 1)}
        >
          ‹
        </button>

        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center">
            <Spinner color="current" className="text-white" />
          </div>
        )}

        {src ? (
          <img src={src} alt={item.title} />
        ) : (
          !loading && (
            <span className="text-sm text-white/50">无法加载预览</span>
          )
        )}

        <button
          type="button"
          className="lightbox-nav next"
          disabled={!canNext}
          aria-label="下一张"
          onClick={() => canNext && onIndexChange(index + 1)}
        >
          ›
        </button>
      </div>

      <div className="lightbox-bottom">
        <span className="lightbox-counter">
          {index + 1} / {items.length}
        </span>
        <div className="lightbox-actions">
          <Button
            size="sm"
            variant="secondary"
            isPending={busyId === item.id && busyMode === "left"}
            isDisabled={busyId === item.id}
            onPress={() => onApply(item, "left")}
            className="h-8 bg-white/12 text-white hover:bg-white/20"
          >
            {({ isPending }) => (
              <>
                {isPending ? <Spinner color="current" size="sm" /> : null}
                {isPending ? "…" : "左屏"}
              </>
            )}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            isPending={busyId === item.id && busyMode === "right"}
            isDisabled={busyId === item.id}
            onPress={() => onApply(item, "right")}
            className="h-8 bg-white/12 text-white hover:bg-white/20"
          >
            {({ isPending }) => (
              <>
                {isPending ? <Spinner color="current" size="sm" /> : null}
                {isPending ? "…" : "右屏"}
              </>
            )}
          </Button>
          <Button
            size="sm"
            isPending={busyId === item.id && busyMode === "both"}
            isDisabled={busyId === item.id}
            onPress={() => onApply(item, "both")}
            className="h-8"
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
  );
}

export function HistoryPanel({ refreshToken, onError }: Props) {
  const notify = useCompactToast();
  const [items, setItems] = useState<WallpaperItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [busyMode, setBusyMode] = useState<ApplyMode | null>(null);

  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  const load = useCallback(
    async (reset: boolean) => {
      if (reset) setLoading(true);
      else setLoadingMore(true);
      try {
        const offset = reset ? 0 : items.length;
        const page = await listHistory(PAGE_SIZE, offset);
        setTotal(page.total);
        setItems((prev) => (reset ? page.items : [...prev, ...page.items]));
        void prefetchThumbs(page.items.length);
      } catch (e) {
        onError(String(e));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [items.length, onError],
  );

  useEffect(() => {
    void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshToken]);

  const openViewer = (item: WallpaperItem) => {
    const idx = items.findIndex((x) => x.id === item.id);
    setViewerIndex(idx >= 0 ? idx : 0);
    setViewerOpen(true);
  };

  const apply = async (item: WallpaperItem, mode: ApplyMode) => {
    if (busyId != null) return;
    const modeText =
      mode === "left" ? "左屏" : mode === "right" ? "右屏" : "全屏";
    setBusyId(item.id);
    setBusyMode(mode);
    const loadingId = notify.loading(`设置${modeText}…`);
    try {
      await setWallpaper(item.id, mode);
      notify.close(loadingId);
      notify.success(
        mode === "left"
          ? "已设为左屏"
          : mode === "right"
            ? "已设为右屏"
            : "已设为全屏",
      );
    } catch (e) {
      notify.close(loadingId);
      onError(String(e));
    } finally {
      setBusyId(null);
      setBusyMode(null);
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
      <div className="panel-empty flex-col gap-1">
        <span>本地暂无历史</span>
        <span className="max-w-xs text-center text-[11px] text-slate-400">
          Bing 接口通常只提供最近约 7 天。点「同步」后，每日运行会自动积累。
        </span>
      </div>
    );
  }

  const hasMore = items.length < total;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-1.5">
        {items.map((item) => (
          <div key={item.id} className="history-row">
            <Thumb item={item} onOpen={openViewer} />
            <button
              type="button"
              className="min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 text-left"
              onClick={() => openViewer(item)}
              title="查看大图"
            >
              <div className="truncate text-[12.5px] font-medium leading-snug text-slate-900">
                {item.title}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-slate-500">
                {formatDate(item.startdate)}
                {item.source === "local" ? " · 本地" : ""}
                {item.fileSize
                  ? ` · ${(item.fileSize / 1024 / 1024).toFixed(1)}MB`
                  : ""}
                {item.copyright
                  ? ` · ${item.copyright.split("(")[0].trim().slice(0, 20)}`
                  : ""}
              </div>
            </button>
            <div className="flex shrink-0 gap-1">
              <Button
                size="sm"
                variant="secondary"
                isPending={busyId === item.id && busyMode === "left"}
                isDisabled={busyId === item.id}
                onPress={() => apply(item, "left")}
                className="h-7 min-w-0 px-2 text-[11px]"
              >
                {({ isPending }) => (
                  <>
                    {isPending ? <Spinner color="current" size="sm" /> : null}
                    {isPending ? "…" : "左"}
                  </>
                )}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                isPending={busyId === item.id && busyMode === "right"}
                isDisabled={busyId === item.id}
                onPress={() => apply(item, "right")}
                className="h-7 min-w-0 px-2 text-[11px]"
              >
                {({ isPending }) => (
                  <>
                    {isPending ? <Spinner color="current" size="sm" /> : null}
                    {isPending ? "…" : "右"}
                  </>
                )}
              </Button>
              <Button
                size="sm"
                isPending={busyId === item.id && busyMode === "both"}
                isDisabled={busyId === item.id}
                onPress={() => apply(item, "both")}
                className="h-7 min-w-0 px-2 text-[11px]"
              >
                {({ isPending }) => (
                  <>
                    {isPending ? <Spinner color="current" size="sm" /> : null}
                    {isPending ? "…" : "全"}
                  </>
                )}
              </Button>
            </div>
          </div>
        ))}
      </div>

      {hasMore && (
        <Button
          size="sm"
          variant="secondary"
          isPending={loadingMore}
          onPress={() => void load(false)}
          className="mt-1 h-8 self-center px-4 text-[12px]"
        >
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : null}
              {isPending
                ? "加载中…"
                : `加载更多（还有 ${total - items.length} 条）`}
            </>
          )}
        </Button>
      )}

      <Lightbox
        items={items}
        index={viewerIndex}
        open={viewerOpen}
        busyId={busyId}
        busyMode={busyMode}
        onClose={() => setViewerOpen(false)}
        onIndexChange={setViewerIndex}
        onApply={apply}
        onError={onError}
      />
    </div>
  );
}
