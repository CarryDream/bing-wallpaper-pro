import { Button, Modal, Spinner } from "@heroui/react";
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

export function HistoryPanel({ refreshToken, onApplied, onError }: Props) {
  const [items, setItems] = useState<WallpaperItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  // lightbox
  const [viewer, setViewer] = useState<WallpaperItem | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerSrc, setViewerSrc] = useState<string>();
  const [viewerLoading, setViewerLoading] = useState(false);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only refreshToken remounts list
  }, [refreshToken]);

  const openViewer = async (item: WallpaperItem) => {
    setViewer(item);
    setViewerOpen(true);
    setViewerSrc(undefined);
    setViewerLoading(true);
    try {
      // 大图预览用 1080P，设壁纸仍可用 UHD
      const path = await ensurePreview(item.id, "preview");
      setViewerSrc(fileToSrc(path));
    } catch (e) {
      onError(String(e));
    } finally {
      setViewerLoading(false);
    }
  };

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
      <div className="panel-empty flex-col gap-1">
        <span>本地暂无历史</span>
        <span className="max-w-xs text-center text-[11px] text-slate-400">
          Bing 接口通常只提供最近约 7 天。点「同步」后，每日运行会自动积累；也会扫描本地壁纸目录中的旧文件。
        </span>
      </div>
    );
  }

  const hasMore = items.length < total;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2 px-0.5">
        <div>
          <h2 className="text-[13px] font-semibold text-slate-900">历史图库</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            点击查看大图 · 默认同步 Bing 并缓存到本地
          </p>
        </div>
        <span className="shrink-0 text-[11px] text-slate-500">
          {items.length}/{total}
        </span>
      </div>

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
              {isPending ? "加载中…" : `加载更多（还有 ${total - items.length} 条）`}
            </>
          )}
        </Button>
      )}

      {/* 大图查看 */}
      <Modal.Backdrop
        isOpen={viewerOpen}
        onOpenChange={setViewerOpen}
        variant="blur"
      >
        <Modal.Container size="cover" placement="center" scroll="inside">
          <Modal.Dialog className="max-h-[92vh] w-full max-w-[920px] overflow-hidden p-0">
            <Modal.CloseTrigger />
            <Modal.Header className="px-4 pb-2 pt-3">
              <Modal.Heading className="pr-8 text-[14px] leading-snug">
                {viewer?.title ?? "壁纸预览"}
              </Modal.Heading>
              {viewer && (
                <p className="mt-0.5 text-[11px] text-muted">
                  {formatDate(viewer.startdate)}
                  {viewer.copyright
                    ? ` · ${viewer.copyright.split("(")[0].trim().slice(0, 48)}`
                    : ""}
                </p>
              )}
            </Modal.Header>
            <Modal.Body className="px-3 pb-2 pt-0">
              <div className="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-xl bg-slate-950">
                {viewerLoading && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/30">
                    <Spinner color="current" className="text-white" />
                  </div>
                )}
                {viewerSrc ? (
                  <img
                    src={viewerSrc}
                    alt={viewer?.title ?? ""}
                    className="max-h-[58vh] w-full object-contain"
                  />
                ) : (
                  !viewerLoading && (
                    <span className="text-sm text-white/60">无法加载预览</span>
                  )
                )}
              </div>
            </Modal.Body>
            <Modal.Footer className="flex flex-wrap gap-2 px-4 pb-4">
              <Button
                size="sm"
                variant="secondary"
                isPending={busyId === viewer?.id}
                onPress={() => viewer && apply(viewer, "left")}
                className="h-8"
              >
                左屏
              </Button>
              <Button
                size="sm"
                variant="secondary"
                isPending={busyId === viewer?.id}
                onPress={() => viewer && apply(viewer, "right")}
                className="h-8"
              >
                右屏
              </Button>
              <Button
                size="sm"
                isPending={busyId === viewer?.id}
                onPress={() => viewer && apply(viewer, "both")}
                className="h-8"
              >
                设为壁纸
              </Button>
              <Button size="sm" variant="tertiary" slot="close" className="h-8">
                关闭
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </div>
  );
}
