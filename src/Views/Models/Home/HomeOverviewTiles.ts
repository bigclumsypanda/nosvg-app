import type { TFunction } from "i18next";
import { LayoutGrid, Plug, Server, Sparkles } from "lucide-react";

import type { AgentSetupStatus } from "@/Views/Models/App/Interfaces/AgentSetupStatus";
import type { HomeOverviewTile } from "./Interfaces/HomeOverviewTile";

export class HomeOverviewTiles
{
  static build(status: AgentSetupStatus, projects: { readonly count: number }, t: TFunction): readonly HomeOverviewTile[]
  {
    return [
      {
        id: "projects",
        icon: LayoutGrid,
        label: t("home:overview.projects"),
        value: String(projects.count),
        display: "metric",
        detail: t("home:overview.projectsDetail"),
        tone: "neutral",
        opens: null,
      },
      {
        id: "model",
        icon: Sparkles,
        label: t("home:overview.model"),
        value: status.defaultModel ?? (status.models > 0 ? t("home:overview.firstModel") : t("home:overview.noModel")),
        display: "text",
        detail: HomeOverviewTiles.modelDetail(status, t),
        tone: status.models === 0 ? "attention" : "neutral",
        opens: "providers",
      },
      {
        id: "servers",
        icon: Plug,
        label: t("home:overview.servers"),
        value: String(status.servers),
        display: "metric",
        detail: t("home:overview.onByDefault", { count: status.serversOnByDefault }),
        tone: "neutral",
        opens: "servers",
      },
      {
        id: "mcpMode",
        icon: Server,
        label: t("home:overview.mcpMode"),
        value: status.mcpModeRunning ? t("home:overview.on") : t("home:overview.off"),
        display: "status",
        detail: status.mcpModePort === null ? t("home:overview.mcpModeOff") : t("home:overview.mcpModePort", { port: status.mcpModePort }),
        tone: status.mcpModeRunning ? "live" : "neutral",
        opens: "mcpMode",
      },
    ];
  }

  private static modelDetail(status: AgentSetupStatus, t: TFunction): string
  {
    if (status.readyProviders === 0) {
      return t("home:overview.addProvider");
    }

    return t("home:overview.modelDetail", { providers: t("home:overview.providerCount", { count: status.readyProviders }), models: t("home:overview.modelCount", { count: status.models }) });
  }
}
