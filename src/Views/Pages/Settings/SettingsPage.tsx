import { Settings } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { WorkspacePage } from "@/Views/Components/Editor/Workspace/WorkspacePage";
import { DiagnosticsSettingsSection } from "@/Views/Containers/Settings/DiagnosticsSettingsSection";
import { InterfaceSettingsSection } from "@/Views/Containers/Settings/InterfaceSettingsSection";
import { NotificationsSection } from "@/Views/Containers/Settings/NotificationsSection";
import { usePreferences } from "@/Views/Providers/Preferences/preferences-context";

export interface SettingsPageProps
{
  readonly bridge?: NativeBridge;
  readonly providerRegistry?: PiProviderRegistry;
}

export function SettingsPage({ bridge, providerRegistry }: SettingsPageProps)
{
  const { t } = useTranslation("home");
  const preferences = usePreferences();

  return (
    <WorkspacePage
      layout="sections"
      header={{ title: t("shell.pages.settings.title"), description: t("shell.pages.settings.description"), icon: Settings }}
      testId="settings-panel"
    >
      <InterfaceSettingsSection />
      <NotificationsSection bridge={bridge} preferences={preferences} />
      {bridge !== undefined && <DiagnosticsSettingsSection bridge={bridge} providerRegistry={providerRegistry} />}
    </WorkspacePage>
  );
}
