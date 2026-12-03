import type { SkillIssue } from "@/Application/Projects/Interfaces/SkillIssue";

import { SKILL_ISSUE_FIELDS, SKILL_REQUIRED_ISSUES } from "./Config/SkillIssueFields";
import type { SkillValidationState } from "./Interfaces/SkillValidationState";
import type { SkillDraftField } from "./Types/SkillDraftField";

export class SkillIssueVisibility
{
  static forField(issues: readonly SkillIssue[], field: SkillDraftField, state: SkillValidationState): readonly SkillIssue[]
  {
    const revealAll = state.submitted || state.touched.has(field);

    return issues.filter((issue) => SKILL_ISSUE_FIELDS[issue.code] === field && (revealAll || !SKILL_REQUIRED_ISSUES.has(issue.code)));
  }

  static firstInvalidField(issues: readonly SkillIssue[]): SkillDraftField | null
  {
    const blocking = issues.find((issue) => issue.severity === "error");

    return blocking === undefined ? null : SKILL_ISSUE_FIELDS[blocking.code];
  }
}
