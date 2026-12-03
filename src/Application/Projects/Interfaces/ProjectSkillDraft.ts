import type { ProjectSkillResourceInput } from "./ProjectSkillResourceInput";

export interface ProjectSkillDraft
{
  readonly previousName?: string;
  readonly name: string;
  readonly description: string;
  readonly body: string;
  readonly enabled: boolean;
  readonly resources: readonly ProjectSkillResourceInput[];
}
