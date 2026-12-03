import { Wrench } from "lucide-react";
import { useTranslation } from "react-i18next";

import { EXPERIMENTAL_FEATURES } from "@/Application/Preferences/Config/ExperimentalFeatures";
import type { ExperimentalFeatureId } from "@/Application/Preferences/Types/ExperimentalFeatureId";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Switch } from "@/Views/Components/Ui/switch";
import { useExperimentalFeatures, useExperimentalFeaturesSnapshot } from "@/Views/Providers/Experimental/experimental-features-context";

import { SettingsListRow } from "../../Components/Projects/SettingsListRow";
import { ENABLED_SWITCH_TONE } from "../../Models/Editor/Inspector/Config/InspectorSwitchTone";

export function AgentFeaturesSection()
{
  const { t } = useTranslation("project");
  const store = useExperimentalFeatures();
  const switches = useExperimentalFeaturesSnapshot();

  const toggle = (id: ExperimentalFeatureId, enabled: boolean): void => {
    void store?.setEnabled(id, enabled).catch((error: unknown) => {
      console.warn("[nosvg] failed to persist an agent tool switch", error);
    });
  };

  return (
    <PageSection icon={Wrench} description={t("agentTools.description")} testId="agent-tools-section" title={t("agentTools.title")}>
      <ul className="flex flex-col">
        {EXPERIMENTAL_FEATURES.map((feature) => (
          <SettingsListRow
            key={feature.id}
            subtitle={t(feature.descriptionKey)}
            testId={`agent-tools-${feature.id}`}
            title={t(feature.labelKey)}
            actions={
              <Switch
                aria-label={t(feature.labelKey)}
                checked={switches[feature.id] ?? feature.defaultEnabled}
                className={ENABLED_SWITCH_TONE}
                data-testid={`agent-tools-${feature.id}-toggle`}
                disabled={store === null}
                size="sm"
                onCheckedChange={(enabled) => toggle(feature.id, enabled)}
              />
            }
          />
        ))}
      </ul>
    </PageSection>
  );
}
