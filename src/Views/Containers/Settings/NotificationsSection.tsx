import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { DEFAULT_AGENT_NOTIFICATIONS_PREFERENCE } from "@/Application/Preferences/Config/AgentNotificationsPreferenceConfig";
import type { AgentNotificationsPreference } from "@/Application/Preferences/Interfaces/AgentNotificationsPreference";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import { PageSection } from "@/Views/Components/App/PageSection";
import { SettingRow } from "@/Views/Components/App/SettingRow";
import { Switch } from "@/Views/Components/Ui/switch";

import { ENABLED_SWITCH_TONE } from "../../Models/Editor/Inspector/Config/InspectorSwitchTone";

interface NotificationsSectionProps
{
  readonly preferences: PreferencesService;
  readonly bridge?: NativeBridge;
}

export function NotificationsSection({ preferences, bridge }: NotificationsSectionProps)
{
  const { t } = useTranslation();
  const [settings, setSettings] = useState<AgentNotificationsPreference>(DEFAULT_AGENT_NOTIFICATIONS_PREFERENCE);
  const revisionRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const revision = revisionRef.current;

    void preferences.getAgentNotifications().then((stored) => {
      if (!cancelled && revisionRef.current === revision) {
        setSettings(stored);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [preferences]);

  const save = async (next: AgentNotificationsPreference): Promise<void> => {
    revisionRef.current += 1;
    setSettings(next);

    try {
      await preferences.setAgentNotifications(next);
    } catch (error) {
      console.warn("[nosvg] failed to persist notification preference", error);
    }
  };

  const setEnabled = (enabled: boolean): void => {
    const next = { ...settings, enabled };

    if (enabled && next.system) {
      void bridge?.ensureSystemNotificationPermission().catch(() => undefined);
    }

    void save(next);
  };

  const setSystem = (system: boolean): void => {
    if (system) {
      void bridge?.ensureSystemNotificationPermission().catch(() => undefined);
    }

    void save({ ...settings, system });
  };

  const setSound = (sound: boolean): void => {
    void save({ ...settings, sound });
  };

  return (
    <PageSection
      description={t("settings:notifications.description")}
      icon={Bell}
      testId="settings-notifications-section"
      title={t("settings:notifications.title")}
      actions={
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          {settings.enabled ? t("settings:notifications.enabledHint") : t("settings:notifications.disabledHint")}
          <Switch
            aria-label={t("settings:notifications.enabled")}
            checked={settings.enabled}
            className={ENABLED_SWITCH_TONE}
            data-testid="settings-notifications-toggle"
            onCheckedChange={setEnabled}
          />
        </label>
      }
    >
      <SettingRow description={t("settings:notifications.systemDescription")} label={t("settings:notifications.system")} muted={!settings.enabled} testId="settings-notifications-system-row">
        <Switch
          aria-label={t("settings:notifications.system")}
          checked={settings.system}
          className={ENABLED_SWITCH_TONE}
          data-testid="settings-notifications-system"
          disabled={!settings.enabled}
          onCheckedChange={setSystem}
        />
      </SettingRow>
      <SettingRow description={t("settings:notifications.soundDescription")} label={t("settings:notifications.sound")} muted={!settings.enabled} testId="settings-notifications-sound-row">
        <Switch
          aria-label={t("settings:notifications.sound")}
          checked={settings.sound}
          className={ENABLED_SWITCH_TONE}
          data-testid="settings-notifications-sound"
          disabled={!settings.enabled}
          onCheckedChange={setSound}
        />
      </SettingRow>
    </PageSection>
  );
}
