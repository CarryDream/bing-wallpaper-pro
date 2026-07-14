import {
  Button,
  Description,
  Input,
  Radio,
  RadioGroup,
  Spinner,
  Switch,
} from "@heroui/react";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import { open } from "@tauri-apps/plugin-dialog";
import { useCallback, useEffect, useState } from "react";
import {
  cleanupStorage,
  formatBytes,
  getSettings,
  getStorageStats,
  saveSettings,
} from "../api";
import type { AppSettings, StorageStats } from "../types";

interface Props {
  onSaved: (msg: string) => void;
  onError: (msg: string) => void;
  onSettingsChanged: () => void;
}

export function SettingsPanel({ onSaved, onError, onSettingsChanged }: Props) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [autostart, setAutostart] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<StorageStats | null>(null);
  const [cleaning, setCleaning] = useState(false);

  const refreshStats = useCallback(async () => {
    try {
      setStats(await getStorageStats());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const s = await getSettings();
        setSettings(s);
        try {
          setAutostart(await isEnabled());
        } catch {
          setAutostart(false);
        }
        await refreshStats();
      } catch (e) {
        onError(String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [onError, refreshStats]);

  const browseDir = async () => {
    if (!settings) return;
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        defaultPath: settings.saveDirectory,
        title: "选择壁纸保存目录",
      });
      if (typeof selected === "string" && selected) {
        setSettings({ ...settings, saveDirectory: selected });
      }
    } catch (e) {
      onError(String(e));
    }
  };

  const toggleAutostart = async (value: boolean) => {
    try {
      if (value) await enable();
      else await disable();
      setAutostart(value);
    } catch (e) {
      onError(String(e));
    }
  };

  const onSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const next = await saveSettings(settings);
      setSettings(next);
      onSettingsChanged();
      onSaved(
        `已保存 · ${next.imageQuality} · 保留 ${next.cleanupKeepDays} 天` +
          (next.showLocalDirectory ? " · 含本地目录" : ""),
      );
      await refreshStats();
    } catch (e) {
      onError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const resetDefaults = () => {
    if (!settings) return;
    setSettings({
      ...settings,
      autoCheckInterval: 2,
      imageQuality: "UHD",
      defaultMode: "both",
      showNotifications: true,
      downloadHistoryDays: 60,
      showLocalDirectory: false,
      autoDownloadOnSync: true,
      cleanupKeepDays: 60,
    });
  };

  const onCleanup = async () => {
    if (!settings) return;
    const days = settings.cleanupKeepDays;
    const ok = window.confirm(
      `将删除 ${days} 天前的壁纸记录与本地文件（不可恢复）。\n确定清理？`,
    );
    if (!ok) return;
    setCleaning(true);
    try {
      // 先保存当前设置，确保 keep days 生效
      await saveSettings(settings);
      const r = await cleanupStorage(days);
      await refreshStats();
      onSettingsChanged();
      onSaved(
        `清理完成 · 删记录 ${r.deletedRecords} · 删文件 ${r.deletedFiles} · 释放 ${formatBytes(r.freedBytes)}`,
      );
    } catch (e) {
      onError(String(e));
    } finally {
      setCleaning(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="panel-empty">
        <Spinner size="sm" />
        <span>加载设置…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-xl border border-black/5 bg-white px-3 shadow-sm">
        <div className="settings-row">
          <div className="settings-label">
            <strong>保存路径</strong>
            <span className="truncate" title={settings.saveDirectory}>
              {settings.saveDirectory}
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onPress={browseDir}
            className="h-7 shrink-0 px-2.5 text-[12px]"
          >
            浏览
          </Button>
        </div>

        <div className="settings-row">
          <div className="settings-label">
            <strong>检查间隔</strong>
            <span>后台同步频率（小时）</span>
          </div>
          <Input
            type="number"
            variant="secondary"
            className="h-8 w-16 text-center text-[12px]"
            value={String(settings.autoCheckInterval)}
            onChange={(e) =>
              setSettings({
                ...settings,
                autoCheckInterval: Math.max(
                  1,
                  Math.min(24, Number(e.target.value) || 1),
                ),
              })
            }
          />
        </div>

        <div className="settings-row items-start">
          <div className="settings-label pt-1">
            <strong>图片质量</strong>
            <span>同步与设壁纸时下载</span>
          </div>
          <RadioGroup
            value={settings.imageQuality}
            onChange={(v) => setSettings({ ...settings, imageQuality: v })}
            name="quality"
            className="shrink-0 gap-1"
          >
            <Radio value="UHD" className="text-[12px]">
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                UHD
              </Radio.Content>
            </Radio>
            <Radio value="1080P" className="text-[12px]">
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                1080P
              </Radio.Content>
            </Radio>
          </RadioGroup>
        </div>

        <div className="settings-row">
          <div className="settings-label">
            <strong>同步时下载</strong>
            <span>拉 Bing 后写入缩略图与完整图路径</span>
          </div>
          <Switch
            size="sm"
            isSelected={settings.autoDownloadOnSync}
            onChange={(v) =>
              setSettings({ ...settings, autoDownloadOnSync: v })
            }
            aria-label="同步时下载"
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Content>
          </Switch>
        </div>

        <div className="settings-row">
          <div className="settings-label">
            <strong>显示本地目录</strong>
            <span>扫描目录中无 Bing 元数据的旧文件并展示</span>
          </div>
          <Switch
            size="sm"
            isSelected={settings.showLocalDirectory}
            onChange={(v) =>
              setSettings({ ...settings, showLocalDirectory: v })
            }
            aria-label="显示本地目录"
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Content>
          </Switch>
        </div>

        <div className="settings-row">
          <div className="settings-label">
            <strong>历史展示条数</strong>
            <span>列表默认加载上限参考</span>
          </div>
          <Input
            type="number"
            variant="secondary"
            className="h-8 w-16 text-center text-[12px]"
            value={String(settings.downloadHistoryDays)}
            onChange={(e) =>
              setSettings({
                ...settings,
                downloadHistoryDays: Math.max(
                  1,
                  Math.min(365, Number(e.target.value) || 1),
                ),
              })
            }
          />
        </div>

        <div className="settings-row">
          <div className="settings-label">
            <strong>更新通知</strong>
            <span>壁纸变化时提示</span>
          </div>
          <Switch
            size="sm"
            isSelected={settings.showNotifications}
            onChange={(v) => setSettings({ ...settings, showNotifications: v })}
            aria-label="更新通知"
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Content>
          </Switch>
        </div>

        <div className="settings-row">
          <div className="settings-label">
            <strong>开机自启</strong>
            <span>启动后进托盘</span>
          </div>
          <div className="flex flex-col items-end gap-0.5">
            <Switch
              size="sm"
              isSelected={autostart}
              onChange={toggleAutostart}
              aria-label="开机自启"
            >
              <Switch.Content>
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
              </Switch.Content>
            </Switch>
            <Description className="!mt-0 text-[10px]">打包后更稳</Description>
          </div>
        </div>
      </div>

      {/* 存储与清理 */}
      <div className="overflow-hidden rounded-xl border border-black/5 bg-white px-3 shadow-sm">
        <div className="settings-row">
          <div className="settings-label">
            <strong>存储占用</strong>
            <span>
              {stats
                ? `${stats.wallpaperCount} 条 · ${stats.fileCount} 文件 · ${formatBytes(stats.totalBytes)}`
                : "计算中…"}
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onPress={() => void refreshStats()}
            className="h-7 px-2.5 text-[12px]"
          >
            刷新
          </Button>
        </div>

        <div className="settings-row">
          <div className="settings-label">
            <strong>清理保留天数</strong>
            <span>删除更早的记录与文件（最少 7 天）</span>
          </div>
          <Input
            type="number"
            variant="secondary"
            className="h-8 w-16 text-center text-[12px]"
            value={String(settings.cleanupKeepDays)}
            onChange={(e) =>
              setSettings({
                ...settings,
                cleanupKeepDays: Math.max(
                  7,
                  Math.min(3650, Number(e.target.value) || 7),
                ),
              })
            }
          />
        </div>

        <div className="settings-row border-b-0">
          <div className="settings-label">
            <strong>清理旧文件</strong>
            <span>防止壁纸目录无限增大</span>
          </div>
          <Button
            size="sm"
            variant="danger"
            isPending={cleaning}
            onPress={onCleanup}
            className="h-7 px-2.5 text-[12px]"
          >
            {({ isPending }) => (
              <>
                {isPending ? <Spinner color="current" size="sm" /> : null}
                {isPending ? "清理中" : "立即清理"}
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="flex gap-2 pt-1">
        <Button
          size="sm"
          isPending={saving}
          onPress={onSave}
          className="h-8 px-3 text-[12px]"
        >
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : null}
              保存
            </>
          )}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onPress={resetDefaults}
          className="h-8 px-3 text-[12px]"
        >
          默认
        </Button>
      </div>
    </div>
  );
}
