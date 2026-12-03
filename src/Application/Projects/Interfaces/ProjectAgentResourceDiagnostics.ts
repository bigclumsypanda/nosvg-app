import type { InvalidProjectSkill } from "./InvalidProjectSkill";

export interface ProjectAgentResourceDiagnostics
{
  readonly instructionsConfigured: boolean;
  readonly instructionsEnabled: boolean;
  readonly instructionsLength: number;
  readonly skillCount: number;
  readonly enabledSkillCount: number;
  readonly skillToolsAvailable: boolean;
  readonly invalidSkills: readonly InvalidProjectSkill[];
}
