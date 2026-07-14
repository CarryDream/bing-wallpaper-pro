import { Tabs, toast } from "@heroui/react";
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
  const [notifyEnabled, setNotifyEnabled] = useState(true);

  const bump = useCallback(() => setRefreshToken((n) => n + 1), []);

  /** 仅系统通知（不弹 toast，避免与 toast.promise 重复） */
  const onApplied = useCallback(
    async (msg: string) => {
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

  const onError = useCallback((msg: string) => {
    toast.danger(msg);
  }, []);

  useEffect(() => {
    getSettings()
      .then((s) => setNotifyEnabled(s.showNotifications))
      .catch(() => {});
  }, [refreshToken]);

  useEffect(() => {
    let unlistenSync: (() => void) | undefined;
    let unlistenUpdate: (() => void) | undefined;

    (async () => {
      unlistenSync = await listen("sync-done", () => {
        bump();
      });
      unlistenUpdate = await listen<SetWallpaperResult>(
        "wallpaper-updated",
        (e) => {
          const msg = `自动更新：${e.payload.title}`;
          toast.success(msg);
          void onApplied(msg);
          bump();
        },
      );
    })();

    bump();

    return () => {
      unlistenSync?.();
      unlistenUpdate?.();
    };
  }, [bump, onApplied]);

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
              onSaved={(msg) => toast.success(msg)}
              onError={onError}
              onSettingsChanged={bump}
            />
          </Tabs.Panel>
        </Tabs>
      </main>
    </div>
  );
}
