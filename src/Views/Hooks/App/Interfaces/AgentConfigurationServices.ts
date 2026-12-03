import type { AgentSkillsService } from "@/Application/AgentLibrary/Interfaces/AgentSkillsService";
import type { ProjectMcpService } from "@/Application/Mcp/Interfaces/ProjectMcpService";
import type { ProjectAgentResourcesService } from "@/Application/Projects/Interfaces/ProjectAgentResourcesService";
import type { ProjectReferenceLibraryService } from "@/Application/Projects/References/Models/ProjectReferenceLibraryService";

export interface AgentConfigurationServices
{
  readonly agentResources: ProjectAgentResourcesService | null;
  readonly mcpConfiguration: ProjectMcpService | null;
  readonly referenceLibrary: ProjectReferenceLibraryService | null;
  readonly librarySkills: AgentSkillsService;
  readonly libraryMcp: ProjectMcpService;
  readonly libraryRevision: number;
}
