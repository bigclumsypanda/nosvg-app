import type { SkillIssue } from "./SkillIssue";

export interface InvalidProjectSkill
{
  readonly name: string;
  readonly issues: readonly SkillIssue[];
}
