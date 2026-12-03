import type { SkillIssue } from "../Interfaces/SkillIssue";

export class AgentResourceError extends Error
{
  readonly issues: readonly SkillIssue[];

  constructor(message: string, issues: readonly SkillIssue[] = [])
  {
    super(message);
    this.name = "AgentResourceError";
    this.issues = issues;
  }
}
