import type { Language } from "@/Shared/Language/Types/Language";

import type { PreferenceLoadState } from "../Types/PreferenceLoadState";
import type { ThemeMode } from "../Types/ThemeMode";
import type { AgentFollowPreference } from "./AgentFollowPreference";
import type { AgentNotificationsPreference } from "./AgentNotificationsPreference";
import type { AppPreferenceValue } from "./AppPreferenceValue";
import type { AppUpdatesPreference } from "./AppUpdatesPreference";
import type { DrawingPanelPreference } from "./DrawingPanelPreference";
import type { EditorLayoutPreference } from "./EditorLayoutPreference";
import type { ExperimentalFeaturesPreference } from "./ExperimentalFeaturesPreference";
import type { FilesPagePreference } from "./FilesPagePreference";
import type { LayerTreePreference } from "./LayerTreePreference";
import type { McpServerPreference } from "./McpServerPreference";
import type { OnboardingPreference } from "./OnboardingPreference";
import type { PanelFoldsPreference } from "./PanelFoldsPreference";
import type { SideRailPreference } from "./SideRailPreference";

export interface PreferencesService
{
  getLocale(): Promise<Language | null>;
  setLocale(locale: Language): Promise<void>;
  getThemeMode(): Promise<ThemeMode>;
  setThemeMode(mode: ThemeMode): Promise<void>;
  getInterfaceScale(): Promise<number>;
  setInterfaceScale(scale: number): Promise<void>;
  getEditorLayout(): Promise<EditorLayoutPreference | null>;
  setEditorLayout(layout: EditorLayoutPreference): Promise<void>;
  getDrawingPanel(): Promise<DrawingPanelPreference>;
  setDrawingPanel(panel: DrawingPanelPreference): Promise<void>;
  getLayerTree(): Promise<LayerTreePreference | null>;
  setLayerTree(state: LayerTreePreference): Promise<void>;
  getMcpServer(): Promise<McpServerPreference>;
  setMcpServer(settings: McpServerPreference): Promise<void>;
  getAgentNotifications(): Promise<AgentNotificationsPreference>;
  setAgentNotifications(notifications: AgentNotificationsPreference): Promise<void>;
  getAgentFollow(): Promise<AgentFollowPreference>;
  setAgentFollow(follow: AgentFollowPreference): Promise<void>;
  getAppUpdates(): Promise<AppUpdatesPreference>;
  setAppUpdates(updates: AppUpdatesPreference): Promise<void>;
  getFilesPage(): Promise<FilesPagePreference>;
  setFilesPage(filesPage: FilesPagePreference): Promise<void>;
  getSideRail(): Promise<SideRailPreference>;
  setSideRail(sideRail: SideRailPreference): Promise<void>;
  getPanelFolds(): Promise<PanelFoldsPreference>;
  setPanelFolds(panelFolds: PanelFoldsPreference): Promise<void>;
  getExperimentalFeatures(): Promise<ExperimentalFeaturesPreference>;
  setExperimentalFeatures(experimental: ExperimentalFeaturesPreference): Promise<void>;
  getOnboarding(): Promise<OnboardingPreference>;
  setOnboarding(onboarding: OnboardingPreference): Promise<void>;
  getStored(): Promise<AppPreferenceValue | null>;
  getLoadState(): Promise<PreferenceLoadState>;
}
