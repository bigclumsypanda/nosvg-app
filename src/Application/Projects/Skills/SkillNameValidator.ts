import { MAX_SKILL_NAME_LENGTH } from "../Config/AgentSkillConfig";
import type { SkillIssue } from "../Interfaces/SkillIssue";

export class SkillNameValidator
{
  static validate(name: string): readonly SkillIssue[]
  {
    const issues: SkillIssue[] = [];

    if (name.length === 0) {
      return [{ code: "name_required", severity: "error" }];
    }

    if (name.length > MAX_SKILL_NAME_LENGTH) {
      issues.push({ code: "name_too_long", severity: "error" });
    }

    if (!/^[a-z0-9-]+$/.test(name)) {
      issues.push({ code: "name_invalid_characters", severity: "error" });
    }

    if (name.startsWith("-")) {
      issues.push({ code: "name_leading_hyphen", severity: "error" });
    }

    if (name.endsWith("-")) {
      issues.push({ code: "name_trailing_hyphen", severity: "error" });
    }

    if (name.includes("--")) {
      issues.push({ code: "name_consecutive_hyphens", severity: "error" });
    }

    if (SkillNameValidator.isReservedWindowsName(name)) {
      issues.push({ code: "name_reserved", severity: "error" });
    }

    return issues;
  }

  private static isReservedWindowsName(name: string): boolean
  {
    const stem = name.split(".")[0]!.toUpperCase();

    if (stem === "CON" || stem === "PRN" || stem === "AUX" || stem === "NUL") {
      return true;
    }

    for (const prefix of ["COM", "LPT"] as const) {
      if (stem.startsWith(prefix)) {
        const tail = stem.slice(prefix.length);

        if (tail.length >= 1 && tail.length <= 2 && /^[0-9]+$/.test(tail)) {
          const value = Number(tail);

          if (value >= 1 && value <= 9) {
            return true;
          }
        }
      }
    }

    return false;
  }
}
