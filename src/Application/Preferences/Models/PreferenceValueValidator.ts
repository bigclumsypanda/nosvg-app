import { AGENT_FOLLOW_MODES } from "../Config/AgentFollowPreferenceConfig";
import { DRAWING_PANEL_SIDES } from "../Config/DrawingPanelPreferenceConfig";
import { EXPERIMENTAL_FEATURE_IDS } from "../Config/ExperimentalFeatures";
import { FILES_TILE_SIZE } from "../Config/FilesPagePreferenceConfig";
import { INTERFACE_SCALE_RANGE } from "../Config/InterfaceScaleConfig";
import { MCP_SERVER_PORT_RANGE } from "../Config/McpServerPreferenceConfig";
import { THEME_MODES } from "../Config/ThemeModes";
import type { AgentFollowPreference } from "../Interfaces/AgentFollowPreference";
import type { AgentNotificationsPreference } from "../Interfaces/AgentNotificationsPreference";
import type { AppUpdatesPreference } from "../Interfaces/AppUpdatesPreference";
import type { DrawingPanelPreference } from "../Interfaces/DrawingPanelPreference";
import type { EditorLayoutPreference } from "../Interfaces/EditorLayoutPreference";
import type { ExperimentalFeaturesPreference } from "../Interfaces/ExperimentalFeaturesPreference";
import type { FilesPagePreference } from "../Interfaces/FilesPagePreference";
import type { LayerTreePreference } from "../Interfaces/LayerTreePreference";
import type { McpServerPreference } from "../Interfaces/McpServerPreference";
import type { OnboardingPreference } from "../Interfaces/OnboardingPreference";
import type { PanelFoldsPreference } from "../Interfaces/PanelFoldsPreference";
import type { SideRailPreference } from "../Interfaces/SideRailPreference";
import type { WindowPreference } from "../Interfaces/WindowPreference";
import type { ExperimentalFeatureId } from "../Types/ExperimentalFeatureId";
import type { ThemeMode } from "../Types/ThemeMode";

export class PreferenceValueValidator
{
  static isThemeMode(value: unknown): value is ThemeMode
  {
    return typeof value === "string" && (THEME_MODES as readonly string[]).includes(value);
  }

  static isInterfaceScale(value: unknown): value is number
  {
    return typeof value === "number" && Number.isFinite(value) && value >= INTERFACE_SCALE_RANGE.min && value <= INTERFACE_SCALE_RANGE.max;
  }

  static isWindowPreference(value: unknown): value is WindowPreference
  {
    if (!PreferenceValueValidator.isPlainRecord(value)) {
      return false;
    }

    return (
      typeof value["width"] === "number"
      && typeof value["height"] === "number"
      && typeof value["maximized"] === "boolean"
    );
  }

  static isEditorLayoutPreference(value: unknown): value is EditorLayoutPreference
  {
    if (!PreferenceValueValidator.isPlainRecord(value)) {
      return false;
    }

    const panels = value["panels"];

    if (!PreferenceValueValidator.isPlainRecord(panels)) {
      return false;
    }

    return Object.values(panels).every((entry) => PreferenceValueValidator.isPlainRecord(entry));
  }

  static isDrawingPanelPreference(value: unknown): value is DrawingPanelPreference
  {
    if (!PreferenceValueValidator.isPlainRecord(value)) {
      return false;
    }

    const side = value["side"];

    return typeof side === "string" && (DRAWING_PANEL_SIDES as readonly string[]).includes(side);
  }

  static isAgentFollowPreference(value: unknown): value is AgentFollowPreference
  {
    if (!PreferenceValueValidator.isPlainRecord(value)) {
      return false;
    }

    const mode = value["mode"];

    return typeof mode === "string" && (AGENT_FOLLOW_MODES as readonly string[]).includes(mode);
  }

  static isLayerTreePreference(value: unknown): value is LayerTreePreference
  {
    if (!PreferenceValueValidator.isPlainRecord(value)) {
      return false;
    }

    const expandedIds = value["expandedIds"];

    return (
      Array.isArray(expandedIds)
      && expandedIds.every((id): id is string => typeof id === "string" && id.length > 0)
      && typeof value["keepExpanded"] === "boolean"
    );
  }

  static isMcpServerPreference(value: unknown): value is McpServerPreference
  {
    if (!PreferenceValueValidator.isPlainRecord(value)) {
      return false;
    }

    const exposure = value["exposure"];
    const port = value["port"];
    const knownExposure = exposure === "loopback" || exposure === "network";

    const disabledTools = value["disabledTools"];
    const validDisabledTools = disabledTools === undefined || (Array.isArray(disabledTools) && disabledTools.every((name) => typeof name === "string"));

    // `requireToken` comes from 0.2.x settings; read and ignored.
    const optionalSwitches = ["shareProjectServers", "requireToken"].every((key) => value[key] === undefined || typeof value[key] === "boolean");

    return knownExposure && PreferenceValueValidator.isMcpServerPort(port) && typeof value["autoStart"] === "boolean" && validDisabledTools && optionalSwitches;
  }

  static isMcpServerPort(value: unknown): value is number
  {
    return typeof value === "number" && Number.isInteger(value) && value >= MCP_SERVER_PORT_RANGE.min && value <= MCP_SERVER_PORT_RANGE.max;
  }

  static isAgentNotificationsPreference(value: unknown): value is AgentNotificationsPreference
  {
    if (!PreferenceValueValidator.isPlainRecord(value)) {
      return false;
    }

    return (
      typeof value["enabled"] === "boolean"
      && typeof value["sound"] === "boolean"
      && typeof value["system"] === "boolean"
    );
  }

  static isAppUpdatesPreference(value: unknown): value is AppUpdatesPreference
  {
    return PreferenceValueValidator.isPlainRecord(value) && typeof value["automatic"] === "boolean";
  }

  static isFilesPagePreference(value: unknown): value is FilesPagePreference
  {
    return PreferenceValueValidator.isPlainRecord(value)
      && typeof value["chatAttachmentsInFiles"] === "boolean"
      && typeof value["tileSize"] === "number"
      && value["tileSize"] >= FILES_TILE_SIZE.min
      && value["tileSize"] <= FILES_TILE_SIZE.max;
  }

  static isSideRailPreference(value: unknown): value is SideRailPreference
  {
    return PreferenceValueValidator.isPlainRecord(value) && typeof value["compact"] === "boolean";
  }

  static isPanelFoldsPreference(value: unknown): value is PanelFoldsPreference
  {
    return PreferenceValueValidator.isPlainRecord(value)
      && typeof value["layers"] === "boolean"
      && typeof value["inspector"] === "boolean"
      && typeof value["chat"] === "boolean";
  }

  static isOnboardingPreference(value: unknown): value is OnboardingPreference
  {
    return PreferenceValueValidator.isPlainRecord(value)
      && Number.isInteger(value["welcomeTour"])
      && (value["welcomeTour"] as number) >= 0
      && (value["firstRunSetup"] === undefined || typeof value["firstRunSetup"] === "boolean");
  }

  static experimentalFeatures(value: unknown): ExperimentalFeaturesPreference | null
  {
    if (!PreferenceValueValidator.isPlainRecord(value)) {
      return null;
    }

    const known: Partial<Record<ExperimentalFeatureId, boolean>> = {};

    for (const [id, enabled] of Object.entries(value)) {
      if (PreferenceValueValidator.isExperimentalFeatureId(id) && typeof enabled === "boolean") {
        known[id] = enabled;
      }
    }

    return Object.keys(known).length === 0 ? null : known;
  }

  private static isExperimentalFeatureId(value: string): value is ExperimentalFeatureId
  {
    return (EXPERIMENTAL_FEATURE_IDS as ReadonlySet<string>).has(value);
  }

  private static isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
}
