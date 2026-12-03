import { BookOpen, Server } from "lucide-react";
import { useTranslation } from "react-i18next";

import { AGENT_LIBRARY_SCOPE_ID } from "@/Application/AgentLibrary/Config/AgentLibraryConfig";
import type { AgentSkillsService } from "@/Application/AgentLibrary/Interfaces/AgentSkillsService";
import type { ProjectMcpService } from "@/Application/Mcp/Interfaces/ProjectMcpService";
import { WorkspacePage } from "@/Views/Components/Editor/Workspace/WorkspacePage";

import { useProjectStatusNotices } from "../../Hooks/Projects/useProjectStatusNotices";
import { ProjectMcpSection } from "./ProjectMcpSection";
import { ProjectSkillsSection } from "./ProjectSkillsSection";
import { ProjectStatusMessages } from "./ProjectStatusMessages";

export interface AgentLibraryPageProps
{
  readonly section: "skills" | "mcp";
  readonly skillsService: AgentSkillsService;
  readonly mcpService: ProjectMcpService;
}

export function AgentLibraryPage({ section, skillsService, mcpService }: AgentLibraryPageProps)
{
  const { t } = useTranslation("home");
  const status = useProjectStatusNotices();

  const header = section === "skills" ? { title: t("shell.pages.skills.title"), description: t("shell.pages.skills.description"), icon: BookOpen } : {
    title: t("shell.pages.mcpServers.title"),
    description: t("shell.pages.mcpServers.description"),
    icon: Server,
  };

  return (
    <WorkspacePage
      layout="sections"
      header={header}
      footer={<ProjectStatusMessages status={status} />}
      testId={`agent-library-${section}`}
    >
      {section === "skills" && <ProjectSkillsSection scopeId={AGENT_LIBRARY_SCOPE_ID} service={skillsService} onNotice={status.showNotice} onError={status.showError} />}
      {section === "mcp" && <ProjectMcpSection scopeId={AGENT_LIBRARY_SCOPE_ID} service={mcpService} onNotice={status.showNotice} onError={status.showError} />}
    </WorkspacePage>
  );
}
