import { Bot } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { ProjectMcpService } from "@/Application/Mcp/Interfaces/ProjectMcpService";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { ProjectAgentResourcesService } from "@/Application/Projects/Interfaces/ProjectAgentResourcesService";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";
import { WorkspacePage } from "@/Views/Components/Editor/Workspace/WorkspacePage";

import { useProjectStatusNotices } from "../../Hooks/Projects/useProjectStatusNotices";
import { AgentFeaturesSection } from "./AgentFeaturesSection";
import { ProjectDiagnosticsSection } from "./ProjectDiagnosticsSection";
import { ProjectInstructionsSection } from "./ProjectInstructionsSection";
import { ProjectMcpSection } from "./ProjectMcpSection";
import { ProjectSkillsSection } from "./ProjectSkillsSection";
import { ProjectStatusMessages } from "./ProjectStatusMessages";

export interface ProjectAgentPageProps
{
  readonly projectId: ProjectId;
  readonly resourcesService: ProjectAgentResourcesService;
  readonly mcpService: ProjectMcpService;
  readonly mcpRuntime?: RemoteMcpSnapshot;
  readonly onReconnectMcp?: (serverId: string) => void;
}

export function ProjectAgentPage({ projectId, resourcesService, mcpService, mcpRuntime, onReconnectMcp }: ProjectAgentPageProps)
{
  const { t } = useTranslation("home");
  const status = useProjectStatusNotices();

  return (
    <WorkspacePage
      layout="sections"
      header={{ title: t("shell.pages.agent.title"), description: t("shell.pages.agent.description"), icon: Bot }}
      footer={<ProjectStatusMessages status={status} />}
      testId="project-agent-panel"
    >
      <ProjectInstructionsSection projectId={projectId} service={resourcesService} onNotice={status.showNotice} onError={status.showError} />
      <AgentFeaturesSection />
      <ProjectSkillsSection scopeId={projectId} service={resourcesService} onNotice={status.showNotice} onError={status.showError} />
      <ProjectMcpSection scopeId={projectId} service={mcpService} runtime={mcpRuntime} onReconnect={onReconnectMcp} onNotice={status.showNotice} onError={status.showError} />
      <ProjectDiagnosticsSection projectId={projectId} service={resourcesService} />
    </WorkspacePage>
  );
}
