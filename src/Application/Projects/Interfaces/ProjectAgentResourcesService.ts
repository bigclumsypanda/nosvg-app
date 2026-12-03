import type { AgentSkillsService } from "@/Application/AgentLibrary/Interfaces/AgentSkillsService";
import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";

import type { ProjectAgentResourceDiagnostics } from "./ProjectAgentResourceDiagnostics";
import type { ProjectInstructions } from "./ProjectInstructions";

export interface ProjectAgentResourcesService extends AgentSkillsService
{
  loadInstructions(projectId: string): Promise<ProjectInstructions>;
  saveInstructions(input: {
    readonly projectId: string;
    readonly markdown: string;
    readonly enabled: boolean;
  }): Promise<ProjectInstructions>;

  diagnostics(projectId: string): Promise<ProjectAgentResourceDiagnostics>;

  runtimeResources(projectId: string): Promise<AgentProjectResources>;
}
