import type { ProjectInstructionsSnapshot } from "./ProjectInstructionsSnapshot";
import type { ProjectLibrarySwitches } from "./ProjectLibrarySwitches";
import type { ProjectMcpServerSnapshot } from "./ProjectMcpServerSnapshot";
import type { ProjectReferenceLibrary } from "./ProjectReferenceLibrary";
import type { ProjectSkillSnapshot } from "./ProjectSkillSnapshot";

// Only public configuration travels: secrets, transcripts and caches never enter the archive.
export interface ProjectAgentConfiguration
{
  readonly instructions: ProjectInstructionsSnapshot;
  readonly skills: readonly ProjectSkillSnapshot[];
  readonly skillsEnabled: boolean;
  readonly mcpServers: readonly ProjectMcpServerSnapshot[];
  readonly librarySwitches: ProjectLibrarySwitches;
  readonly references: ProjectReferenceLibrary;
}
