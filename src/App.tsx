import { Button, Spinner, Tabs } from "@heroui/react";
import { listen } from "@tauri-apps/api/event";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { useCallback, useEffect, useState } from "react";
import { getSettings, syncBing } from "./api";
import { HistoryPanel } from "./components/HistoryPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { TodayPanel } from "./components/TodayPanel";
import type { SetWallpaperResult } from "./types";
import logoUrl from "./assets/logo.png";

export default function App() {
  const [tab, setTab] = useState("today");
  const [refreshToken, setRefreshToken] = useState(0);
  const [syncing, setSyncing] = useState(false);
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
      unlistenSync = await listen("sync-done", () => {
        bump();
        setStatus("已同步最新数据");
      });
      unlistenUpdate = await listen<SetWallpaperResult>(
        "wallpaper-updated",
        (e) => {
          void onApplied(`自动更新：${e.payload.title}`);
          bump();
        },
      );
    })();

    // 后台静默同步：不阻塞首屏渲染；后端 boot 线程也会同步
    void (async () => {
      try {
        setSyncing(true);
        await syncBing();
        bump();
      } catch (e) {
        console.warn(e);
      } finally {
        setSyncing(false);
      }
    })();

    // 立刻尝试读本地库，不等待网络
    bump();

    return () => {
      unlistenSync?.();
      unlistenUpdate?.();
    };
  }, [bump, onApplied]);

  const handleSync = async () => {
    setSyncing(true);
    setError(null);
    try {
      const r = await syncBing();
      bump();
      setStatus(
        `已同步 ${r.upserted} 条 · 下载 ${r.downloaded} 个文件` +
          (r.localImported > 0 ? ` · 本地 ${r.localImported}` : ""),
      );
    } catch (e) {
      onError(String(e));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="flex min-w-0 items-center gap-2">
          <img
            src={logoUrl}
            alt=""
            width={22}
            height={22}
            className="shrink-0 rounded-[6px] shadow-sm"
          />
          <div className="min-w-0 leading-tight">
            <h1 className="truncate text-[13px] font-semibold tracking-tight text-slate-900">
              Bing 壁纸 Pro
            </h1>
          </div>
        </div>
        <Button
          size="sm"
          variant="secondary"
          isPending={syncing}
          onPress={handleSync}
          className="h-7 min-h-7 shrink-0 px-2.5 text-[12px]"
        >
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : null}
              {isPending ? "同步中" : "同步"}
            </>
          )}
        </Button>
      </header>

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
