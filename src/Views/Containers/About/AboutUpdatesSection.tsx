import { Download } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";
import { AppVersionLabel } from "@/Shared/Lib/Models/AppVersionLabel";
import { PageSection } from "@/Views/Components/App/PageSection";
import { SettingsListRow } from "@/Views/Components/Projects/SettingsListRow";
import { Switch } from "@/Views/Components/Ui/switch";
import { AppUpdateStatusCard } from "@/Views/Components/Updates/AppUpdateStatusCard";
import { useAppUpdateActions } from "@/Views/Hooks/App/useAppUpdateActions";
import type { AboutUpdatesSectionProps } from "@/Views/Models/About/Interfaces/AboutUpdatesSectionProps";
import { ENABLED_SWITCH_TONE } from "@/Views/Models/Editor/Inspector/Config/InspectorSwitchTone";
import { AppUpdateStatusPresenter } from "@/Views/Models/Updates/AppUpdateStatusPresenter";
import { useAppUpdates, useAppUpdateSnapshot } from "@/Views/Providers/Updates/app-updates-context";
import { DateTimeFormatter } from "@/Views/Translations";

export function AboutUpdatesSection({ browser, appVersion }: AboutUpdatesSectionProps)
{
  const { t, i18n } = useTranslation("app");
  const updates = useAppUpdates();
  const snapshot = useAppUpdateSnapshot();
  const actions = useAppUpdateActions(browser);
  const [saveFailed, setSaveFailed] = useState(false);

  if (updates === null || snapshot === null) {
    return null;
  }

  const language = LanguageDetector.isSupported(i18n.resolvedLanguage) ? i18n.resolvedLanguage : "en";
  const lastChecked = snapshot.lastCheckedAt === null ? null : DateTimeFormatter.formatTime(snapshot.lastCheckedAt, language);
  const view = AppUpdateStatusPresenter.present(snapshot.state, lastChecked);

  const setAutomatic = (automatic: boolean): void => {
    setSaveFailed(false);

    void updates.setAutomatic(automatic).catch((error: unknown) => {
      console.warn("[nosvg] failed to persist the update preference", error);
      setSaveFailed(true);
    });
  };

  return (
    <PageSection icon={Download} description={t("updates.description")} testId="about-updates" title={t("updates.title")}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-muted-foreground">{t("updates.currentVersion")}</span>
        <span data-testid="about-updates-version">{appVersion === undefined ? "—" : AppVersionLabel.format(appVersion)}</span>
      </div>
      <AppUpdateStatusCard layout="panel" view={view} onAction={actions.run} onOpenLink={actions.openLink} />
      {actions.failedUrl !== null && (
        <p className="text-xs text-destructive" role="alert">
          {t("updates.openLinkFailed", { url: actions.failedUrl })}
        </p>
      )}
      <ul className="flex flex-col">
        <SettingsListRow
          subtitle={t("updates.automaticHint")}
          testId="about-updates-automatic-row"
          title={t("updates.automatic")}
          actions={
            <Switch
              aria-label={t("updates.automatic")}
              checked={snapshot.automatic}
              className={ENABLED_SWITCH_TONE}
              data-testid="about-updates-automatic"
              size="sm"
              onCheckedChange={setAutomatic}
            />
          }
        >
          {saveFailed && (
            <p className="text-[11px] text-destructive" role="alert">
              {t("updates.automaticSaveFailed")}
            </p>
          )}
        </SettingsListRow>
      </ul>
    </PageSection>
  );
}
