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
import { useEffect, useState } from "react";
import { getSettings, saveSettings } from "../api";
import type { AppSettings } from "../types";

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
      } catch (e) {
        onError(String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [onError]);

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
        `已保存 · ${next.imageQuality} · ${next.autoCheckInterval}h · ${next.downloadHistoryDays}天`,
      );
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
      downloadHistoryDays: 15,
    });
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
            <span>UHD 失败会自动降到 1080P</span>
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
            <strong>历史展示</strong>
            <span>列表优先展示最近 N 条，可点加载更多</span>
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
