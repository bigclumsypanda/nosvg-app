import type { Language } from "@/Shared/Language/Types/Language";

import type { ThemeMode } from "../Types/ThemeMode";
import type { AgentFollowPreference } from "./AgentFollowPreference";
import type { AgentNotificationsPreference } from "./AgentNotificationsPreference";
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
import type { WindowPreference } from "./WindowPreference";

export interface AppPreferenceValue
{
  readonly version: 1;
  readonly locale?: Language;
  readonly themeMode?: ThemeMode;
  readonly interfaceScale?: number;
  readonly window?: WindowPreference;
  readonly editorLayout?: EditorLayoutPreference;
  readonly layerTree?: LayerTreePreference;
  readonly drawingPanel?: DrawingPanelPreference;
  readonly mcpServer?: McpServerPreference;
  readonly notifications?: AgentNotificationsPreference;
  readonly agentFollow?: AgentFollowPreference;
  readonly updates?: AppUpdatesPreference;
  readonly filesPage?: FilesPagePreference;
  readonly sideRail?: SideRailPreference;
  readonly panelFolds?: PanelFoldsPreference;
  readonly experimental?: ExperimentalFeaturesPreference;
  readonly onboarding?: OnboardingPreference;
}
