import type { ProjectSkillResourceRecord } from "./ProjectSkillResourceRecord";

export interface ProjectSkillResourceRepository
{
  list(skillId: string): Promise<readonly ProjectSkillResourceRecord[]>;
  get(skillId: string, relativePath: string): Promise<ProjectSkillResourceRecord | null>;
  count(skillId: string): Promise<number>;
}
