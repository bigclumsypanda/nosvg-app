import type { SkillResourceDraft } from "./SkillResourceDraft";

export interface SkillDraftState
{
  readonly previousName: string | null;
  readonly name: string;
  readonly description: string;
  readonly body: string;
  readonly enabled: boolean;
  readonly resources: readonly SkillResourceDraft[];
}
