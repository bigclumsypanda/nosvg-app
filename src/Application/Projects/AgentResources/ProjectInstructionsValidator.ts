import { MAX_PROJECT_INSTRUCTIONS_LENGTH } from "../Config/AgentResourceConfig";
import type { SkillIssue } from "../Interfaces/SkillIssue";

export class ProjectInstructionsValidator
{
  static validate(markdown: string): SkillIssue | null
  {
    return markdown.length > MAX_PROJECT_INSTRUCTIONS_LENGTH ? { code: "instructions_too_long", severity: "error" } : null;
  }
}
