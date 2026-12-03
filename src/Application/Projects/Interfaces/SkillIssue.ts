import type { SkillIssueCode } from "../Types/SkillIssueCode";

export interface SkillIssue
{
  readonly code: SkillIssueCode;
  readonly severity: "error" | "warning";
}
