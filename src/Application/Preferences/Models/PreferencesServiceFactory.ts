import type { PreferenceRepository } from "@/Application/Persistence/Interfaces/PreferenceRepository";

import { DEFAULT_AGENT_FOLLOW_PREFERENCE } from "../Config/AgentFollowPreferenceConfig";
import { DEFAULT_AGENT_NOTIFICATIONS_PREFERENCE } from "../Config/AgentNotificationsPreferenceConfig";
import { DEFAULT_APP_UPDATES_PREFERENCE } from "../Config/AppUpdatesPreferenceConfig";
import { DEFAULT_DRAWING_PANEL_PREFERENCE } from "../Config/DrawingPanelPreferenceConfig";
import { DEFAULT_EXPERIMENTAL_FEATURES_PREFERENCE } from "../Config/ExperimentalFeatures";
import { DEFAULT_FILES_PAGE_PREFERENCE } from "../Config/FilesPagePreferenceConfig";
import { DEFAULT_INTERFACE_SCALE } from "../Config/InterfaceScaleConfig";
import { DEFAULT_MCP_SERVER_PREFERENCE } from "../Config/McpServerPreferenceConfig";
import { DEFAULT_ONBOARDING_PREFERENCE } from "../Config/OnboardingPreferenceConfig";
import { DEFAULT_PANEL_FOLDS_PREFERENCE } from "../Config/PanelFoldsPreferenceConfig";
import { CURRENT_PREFERENCES_VERSION, PREFERENCES_KEY } from "../Config/SerializationConfig";
import { DEFAULT_SIDE_RAIL_PREFERENCE } from "../Config/SideRailPreferenceConfig";
import type { AgentFollowPreference } from "../Interfaces/AgentFollowPreference";
import type { AgentNotificationsPreference } from "../Interfaces/AgentNotificationsPreference";
import type { AppPreferenceValue } from "../Interfaces/AppPreferenceValue";
import type { AppUpdatesPreference } from "../Interfaces/AppUpdatesPreference";
import type { DrawingPanelPreference } from "../Interfaces/DrawingPanelPreference";
import type { EditorLayoutPreference } from "../Interfaces/EditorLayoutPreference";
import type { ExperimentalFeaturesPreference } from "../Interfaces/ExperimentalFeaturesPreference";
import type { FilesPagePreference } from "../Interfaces/FilesPagePreference";
import type { LayerTreePreference } from "../Interfaces/LayerTreePreference";
import type { McpServerPreference } from "../Interfaces/McpServerPreference";
import type { OnboardingPreference } from "../Interfaces/OnboardingPreference";
import type { PanelFoldsPreference } from "../Interfaces/PanelFoldsPreference";
import type { PreferencesService } from "../Interfaces/PreferencesService";
import type { SideRailPreference } from "../Interfaces/SideRailPreference";
import type { PreferenceLoadState } from "../Types/PreferenceLoadState";
import type { ThemeMode } from "../Types/ThemeMode";
import { PreferenceSerializer } from "./PreferenceSerializer";

export class PreferencesServiceFactory
{
  static create(repository: PreferenceRepository): PreferencesService
  {
    // Serialize read-modify-write cycles: overlapping writes would read the same snapshot and drop each other's slots.
    let writeQueue: Promise<void> = Promise.resolve();

    async function load(): Promise<PreferenceLoadState>
    {
      let raw: string | null;

      try {
        raw = await repository.get(PREFERENCES_KEY);
      } catch {
        return { status: "unavailable", value: null };
      }

      if (raw === null) {
        return { status: "missing", value: null };
      }

      const value = PreferenceSerializer.decode(raw);

      return value === null ? { status: "unusable", value: null } : { status: "ok", value };
    }

    async function read(): Promise<AppPreferenceValue | null>
    {
      return (await load()).value;
    }

    async function writeNow(patch: Partial<Omit<AppPreferenceValue, "version">>): Promise<void>
    {
      const current = (await read()) ?? { version: CURRENT_PREFERENCES_VERSION };

      const next: AppPreferenceValue = {
        ...current,
        ...patch,
        version: CURRENT_PREFERENCES_VERSION,
      };

      await repository.set(PREFERENCES_KEY, PreferenceSerializer.encode(next), new Date().toISOString());
    }

    function write(patch: Partial<Omit<AppPreferenceValue, "version">>): Promise<void>
    {
      const task = writeQueue.then(() => writeNow(patch));
      writeQueue = task.then(() => undefined, () => undefined);

      return task;
    }

    return {
      async getLocale()
      {
        return (await read())?.locale ?? null;
      },
      async setLocale(locale)
      {
        await write({ locale });
      },
      async getThemeMode(): Promise<ThemeMode>
      {
        return (await read())?.themeMode ?? "system";
      },
      async setThemeMode(themeMode)
      {
        await write({ themeMode });
      },
      async getInterfaceScale(): Promise<number>
      {
        return (await read())?.interfaceScale ?? DEFAULT_INTERFACE_SCALE;
      },
      async setInterfaceScale(interfaceScale)
      {
        await write({ interfaceScale });
      },
      async getEditorLayout(): Promise<EditorLayoutPreference | null>
      {
        return (await read())?.editorLayout ?? null;
      },
      async setEditorLayout(editorLayout)
      {
        await write({ editorLayout });
      },
      async getDrawingPanel(): Promise<DrawingPanelPreference>
      {
        return (await read())?.drawingPanel ?? DEFAULT_DRAWING_PANEL_PREFERENCE;
      },
      async setDrawingPanel(drawingPanel)
      {
        await write({ drawingPanel });
      },
      async getLayerTree(): Promise<LayerTreePreference | null>
      {
        return (await read())?.layerTree ?? null;
      },
      async setLayerTree(layerTree)
      {
        await write({ layerTree });
      },
      async getMcpServer(): Promise<McpServerPreference>
      {
        return (await read())?.mcpServer ?? DEFAULT_MCP_SERVER_PREFERENCE;
      },
      async setMcpServer(mcpServer)
      {
        await write({ mcpServer });
      },
      async getAgentNotifications(): Promise<AgentNotificationsPreference>
      {
        return (await read())?.notifications ?? DEFAULT_AGENT_NOTIFICATIONS_PREFERENCE;
      },
      async setAgentNotifications(notifications)
      {
        await write({ notifications });
      },
      async getAgentFollow(): Promise<AgentFollowPreference>
      {
        return (await read())?.agentFollow ?? DEFAULT_AGENT_FOLLOW_PREFERENCE;
      },
      async setAgentFollow(agentFollow)
      {
        await write({ agentFollow });
      },
      async getAppUpdates(): Promise<AppUpdatesPreference>
      {
        return (await read())?.updates ?? DEFAULT_APP_UPDATES_PREFERENCE;
      },
      async setAppUpdates(updates)
      {
        await write({ updates });
      },
      async getFilesPage(): Promise<FilesPagePreference>
      {
        return (await read())?.filesPage ?? DEFAULT_FILES_PAGE_PREFERENCE;
      },
      async setFilesPage(filesPage)
      {
        await write({ filesPage });
      },
      async getSideRail(): Promise<SideRailPreference>
      {
        return (await read())?.sideRail ?? DEFAULT_SIDE_RAIL_PREFERENCE;
      },
      async setSideRail(sideRail)
      {
        await write({ sideRail });
      },
      async getPanelFolds(): Promise<PanelFoldsPreference>
      {
        return (await read())?.panelFolds ?? DEFAULT_PANEL_FOLDS_PREFERENCE;
      },
      async setPanelFolds(panelFolds)
      {
        await write({ panelFolds });
      },
      async getExperimentalFeatures(): Promise<ExperimentalFeaturesPreference>
      {
        return (await read())?.experimental ?? DEFAULT_EXPERIMENTAL_FEATURES_PREFERENCE;
      },
      async setExperimentalFeatures(experimental)
      {
        await write({ experimental });
      },
      async getOnboarding(): Promise<OnboardingPreference>
      {
        return (await read())?.onboarding ?? DEFAULT_ONBOARDING_PREFERENCE;
      },
      async setOnboarding(onboarding)
      {
        await write({ onboarding });
      },
      async getStored()
      {
        return read();
      },
      getLoadState()
      {
        return load();
      },
    };
  }
}
