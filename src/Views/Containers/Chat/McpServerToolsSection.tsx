import { Server, Wrench } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { ExperimentalAgentFeatures } from "@/Application/Agents/Models/ExperimentalAgentFeatures";
import { ProjectMcpToolExposure } from "@/Application/McpServer/Models/ProjectMcpToolExposure";
import { ExperimentalFeatureGate } from "@/Application/Preferences/Models/ExperimentalFeatureGate";
import { PageSection } from "@/Views/Components/App/PageSection";
import { useMcpServerSnapshot } from "@/Views/Hooks/Chat/useMcpServerSnapshot";
import { MCP_SERVER_TOOL_GROUP_ICONS } from "@/Views/Models/Chat/McpServer/Config/McpServerToolIcons";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";
import { McpServerToolPresetMatcher } from "@/Views/Models/Chat/McpServer/McpServerToolPresetMatcher";
import { McpServerVisibleTools } from "@/Views/Models/Chat/McpServer/McpServerVisibleTools";
import { useExperimentalFeaturesSnapshot } from "@/Views/Providers/Experimental/experimental-features-context";

import { McpServerToolGroupCard } from "./McpServerToolGroupCard";
import { McpServerToolPresetPicker } from "./McpServerToolPresetPicker";

export function McpServerToolsSection({ controller }: { readonly controller: McpServerController })
{
  const { t } = useTranslation("editor");
  const snapshot = useMcpServerSnapshot(controller);
  const disabled = new Set(snapshot.settings.disabledTools ?? []);
  const shared = ProjectMcpToolExposure.allowed(snapshot.settings);
  const projectServers = controller.projectTools.servers();
  const switches = useExperimentalFeaturesSnapshot();
  const groups = useMemo(() => McpServerVisibleTools.groups(new ExperimentalAgentFeatures(new ExperimentalFeatureGate(() => switches)).hiddenToolNames()), [switches]);
  const visible = groups.flatMap((group) => group.tools);
  const enabledCount = visible.filter((tool) => !disabled.has(tool)).length;
  const active = McpServerToolPresetMatcher.active(disabled);

  return (
    <PageSection
      icon={Wrench}
      actions={<span className="text-[11px] text-muted-foreground tabular-nums">{t("chat.mcp.toolsCount", { enabled: enabledCount, total: visible.length })}</span>}
      description={t("chat.mcp.toolsHint")}
      testId="mcp-server-tools"
      title={t("chat.mcp.tools")}
    >
      <McpServerToolPresetPicker active={active} controller={controller} />
      {active === null && <p className="text-[11px] text-muted-foreground" role="status">{t("chat.mcp.presetCustom")}</p>}
      <div className="flex flex-col gap-2">
        {groups.map((group) => (
          <McpServerToolGroupCard
            key={group.id}
            controller={controller}
            disabled={disabled}
            hint={t(`chat.mcp.toolGroupHints.${group.id}`)}
            icon={MCP_SERVER_TOOL_GROUP_ICONS[group.id]}
            label={(tool) => t(`chat.mcp.toolLabels.${tool}`)}
            testId={`mcp-tool-group-${group.id}`}
            title={t(`chat.mcp.toolGroups.${group.id}`)}
            tools={group.tools}
          />
        ))}
        {shared && projectServers.map(({ server, tools }) => (
          <McpServerToolGroupCard
            key={server.serverId}
            controller={controller}
            disabled={disabled}
            hint={t("chat.mcp.projectServerHint", { status: t(`chat.mcp.serverStatus.${server.status}`), count: tools.length })}
            icon={Server}
            label={(tool) => tools.find((binding) => binding.modelName === tool)?.toolName ?? tool}
            testId={`mcp-tool-group-project-${server.serverId}`}
            title={t("chat.mcp.projectServerGroup", { name: server.displayName })}
            tools={tools.map((binding) => binding.modelName)}
          />
        ))}
      </div>
    </PageSection>
  );
}
