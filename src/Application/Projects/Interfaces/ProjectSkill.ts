import type { ProjectSkillResource } from "./ProjectSkillResource";

export interface ProjectSkill
{
  readonly name: string;
  readonly description: string;
  readonly body: string;
  readonly enabled: boolean;
  readonly resources: readonly ProjectSkillResource[];
}
