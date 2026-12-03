import type { SkillDraftField } from "../Types/SkillDraftField";

export interface SkillValidationState
{
  readonly touched: ReadonlySet<SkillDraftField>;
  readonly submitted: boolean;
}
