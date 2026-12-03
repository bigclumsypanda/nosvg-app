import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";

import { CURRENT_PREFERENCES_VERSION } from "../Config/SerializationConfig";
import type { AppPreferenceValue } from "../Interfaces/AppPreferenceValue";
import { PreferenceValueValidator } from "./PreferenceValueValidator";

export class PreferenceSerializer
{
  static encode(value: AppPreferenceValue): string
  {
    return JSON.stringify(value);
  }

  static decode(raw: string): AppPreferenceValue | null
  {
    let parsed: unknown;

    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }

    return PreferenceSerializer.migrate(parsed);
  }

  static migrate(value: unknown): AppPreferenceValue | null
  {
    if (typeof value !== "object" || value === null) {
      return null;
    }

    const record = value as Readonly<Record<string, unknown>>;
    const version = record["version"];

    if (version !== undefined && version !== CURRENT_PREFERENCES_VERSION) {
      return null;
    }

    return PreferenceSerializer.normalize(record);
  }

  private static normalize(record: Readonly<Record<string, unknown>>): AppPreferenceValue | null
  {
    const {
      locale,
      themeMode,
      interfaceScale,
      window: windowPreference,
      editorLayout,
      drawingPanel,
      layerTree,
      mcpServer,
      notifications,
      agentFollow,
      updates,
      filesPage,
      sideRail,
      panelFolds,
      experimental,
      onboarding,
    } = record;

    const value: AppPreferenceValue = {
      version: CURRENT_PREFERENCES_VERSION,
      ...(LanguageDetector.isSupported(locale) ? { locale } : {}),
      ...(PreferenceValueValidator.isThemeMode(themeMode) ? { themeMode } : {}),
      ...(PreferenceValueValidator.isInterfaceScale(interfaceScale) ? { interfaceScale } : {}),
      ...(PreferenceValueValidator.isWindowPreference(windowPreference) ? { window: windowPreference } : {}),
      ...(PreferenceValueValidator.isEditorLayoutPreference(editorLayout) ? { editorLayout } : {}),
      ...(PreferenceValueValidator.isDrawingPanelPreference(drawingPanel) ? { drawingPanel } : {}),
      ...(PreferenceValueValidator.isLayerTreePreference(layerTree) ? { layerTree } : {}),
      ...(PreferenceValueValidator.isMcpServerPreference(mcpServer) ? { mcpServer } : {}),
      ...(PreferenceValueValidator.isAgentNotificationsPreference(notifications) ? { notifications } : {}),
      ...(PreferenceValueValidator.isAgentFollowPreference(agentFollow) ? { agentFollow } : {}),
      ...(PreferenceValueValidator.isAppUpdatesPreference(updates) ? { updates } : {}),
      ...(PreferenceValueValidator.isFilesPagePreference(filesPage) ? { filesPage } : {}),
      ...(PreferenceValueValidator.isSideRailPreference(sideRail) ? { sideRail } : {}),
      ...(PreferenceValueValidator.isPanelFoldsPreference(panelFolds) ? { panelFolds } : {}),
      ...PreferenceSerializer.experimentalSlot(experimental),
      ...(PreferenceValueValidator.isOnboardingPreference(onboarding) ? { onboarding } : {}),
    };

    if (Object.keys(value).length === 1) {
      return null;
    }

    return value;
  }

  private static experimentalSlot(value: unknown): Pick<AppPreferenceValue, "experimental">
  {
    const experimental = PreferenceValueValidator.experimentalFeatures(value);

    return experimental === null ? {} : { experimental };
  }
}
