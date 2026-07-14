import { Spinner, Tabs, toast } from "@heroui/react";
import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useState } from "react";
import { HistoryPanel } from "./components/HistoryPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { TodayPanel } from "./components/TodayPanel";
import type { SetWallpaperResult } from "./types";

export default function App() {
  const [tab, setTab] = useState("today");
  const [refreshToken, setRefreshToken] = useState(0);
  /** 启动静默同步 / 后台拉取中 */
  const [silentLoading, setSilentLoading] = useState(true);

  const bump = useCallback(() => setRefreshToken((n) => n + 1), []);

  const onError = useCallback((msg: string) => {
    toast.danger(msg);
  }, []);

  useEffect(() => {
    let unlistenSync: (() => void) | undefined;
    let unlistenUpdate: (() => void) | undefined;
    // 若已结束仍未收到事件，最长 90s 后收起指示器
    const safety = window.setTimeout(() => setSilentLoading(false), 90_000);

    (async () => {
      setSilentLoading(true);
      unlistenSync = await listen("sync-done", () => {
        setSilentLoading(false);
        bump();
      });
      unlistenUpdate = await listen<SetWallpaperResult>(
        "wallpaper-updated",
        (e) => {
          toast.success(`自动更新：${e.payload.title}`);
          bump();
        },
      );
    })();

    // 立刻读本地库
    bump();

    return () => {
      window.clearTimeout(safety);
      unlistenSync?.();
      unlistenUpdate?.();
    };
  }, [bump]);

  return (
    <div className="app-shell">
      <main className="app-main">
        <Tabs
          className="flex min-h-0 flex-1 flex-col"
          selectedKey={tab}
          onSelectionChange={(key) => setTab(String(key))}
          variant="secondary"
        >
          <Tabs.ListContainer className="shrink-0">
            <Tabs.List
              aria-label="主导航"
              className="w-full *:h-7 *:px-2.5 *:text-[12px]"
            >
              <Tabs.Tab id="today">
                今日
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="history">
                历史
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="settings">
                设置
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>

          <Tabs.Panel id="today" className="app-scroll mt-2 min-h-0 flex-1 pt-0">
            <TodayPanel refreshToken={refreshToken} onError={onError} />
          </Tabs.Panel>
          <Tabs.Panel
            id="history"
            className="app-scroll mt-2 min-h-0 flex-1 pt-0"
          >
            <HistoryPanel refreshToken={refreshToken} onError={onError} />
          </Tabs.Panel>
          <Tabs.Panel
            id="settings"
            className="app-scroll mt-2 min-h-0 flex-1 pt-0"
          >
            <SettingsPanel
              onSaved={(msg) => toast.success(msg)}
              onError={onError}
              onSettingsChanged={bump}
            />
          </Tabs.Panel>
        </Tabs>
      </main>

      {silentLoading && (
        <div className="silent-sync-badge" role="status" aria-live="polite">
          <Spinner size="sm" color="current" />
          <span>同步壁纸中…</span>
        </div>
      )}
    </div>
  );
}
