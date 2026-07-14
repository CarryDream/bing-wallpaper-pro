import { Tabs } from "@heroui/react";
import { listen } from "@tauri-apps/api/event";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { useCallback, useEffect, useState } from "react";
import { getSettings } from "./api";
import { HistoryPanel } from "./components/HistoryPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { TodayPanel } from "./components/TodayPanel";
import type { SetWallpaperResult } from "./types";

export default function App() {
  const [tab, setTab] = useState("today");
  const [refreshToken, setRefreshToken] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notifyEnabled, setNotifyEnabled] = useState(true);

  const bump = useCallback(() => setRefreshToken((n) => n + 1), []);

  const onError = useCallback((msg: string) => {
    setError(msg);
    setStatus(null);
  }, []);

  const onApplied = useCallback(
    async (msg: string) => {
      setError(null);
      setStatus(msg);
      if (!notifyEnabled) return;
      try {
        let granted = await isPermissionGranted();
        if (!granted) {
          const p = await requestPermission();
          granted = p === "granted";
        }
        if (granted) {
          sendNotification({ title: "Bing 壁纸 Pro", body: msg });
        }
      } catch {
        // optional
      }
    },
    [notifyEnabled],
  );

  useEffect(() => {
    getSettings()
      .then((s) => setNotifyEnabled(s.showNotifications))
      .catch(() => {});
  }, [refreshToken]);

  useEffect(() => {
    if (!status && !error) return;
    const t = window.setTimeout(() => {
      setStatus(null);
      setError(null);
    }, 3200);
    return () => window.clearTimeout(t);
  }, [status, error]);

  useEffect(() => {
    let unlistenSync: (() => void) | undefined;
    let unlistenUpdate: (() => void) | undefined;

    (async () => {
      // 后端启动线程静默同步完成后刷新 UI（不弹状态文案）
      unlistenSync = await listen("sync-done", () => {
        bump();
      });
      unlistenUpdate = await listen<SetWallpaperResult>(
        "wallpaper-updated",
        (e) => {
          void onApplied(`自动更新：${e.payload.title}`);
          bump();
        },
      );
    })();

    // 立刻读本地库；后台静默同步由 Rust 启动线程负责
    bump();

    return () => {
      unlistenSync?.();
      unlistenUpdate?.();
    };
  }, [bump, onApplied]);

  return (
    <div className="app-shell">
      {(status || error) && (
        <div className={`status-bar ${error ? "err" : "ok"}`}>
          {error || status}
        </div>
      )}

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
            <TodayPanel
              refreshToken={refreshToken}
              onApplied={onApplied}
              onError={onError}
            />
          </Tabs.Panel>
          <Tabs.Panel
            id="history"
            className="app-scroll mt-2 min-h-0 flex-1 pt-0"
          >
            <HistoryPanel
              refreshToken={refreshToken}
              onApplied={onApplied}
              onError={onError}
            />
          </Tabs.Panel>
          <Tabs.Panel
            id="settings"
            className="app-scroll mt-2 min-h-0 flex-1 pt-0"
          >
            <SettingsPanel
              onSaved={(msg) => {
                setError(null);
                setStatus(msg);
              }}
              onError={onError}
              onSettingsChanged={bump}
            />
          </Tabs.Panel>
        </Tabs>
      </main>
    </div>
  );
}
