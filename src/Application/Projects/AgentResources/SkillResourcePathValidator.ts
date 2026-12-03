import { MAX_SKILL_RESOURCE_PATH_LENGTH, SKILL_RESOURCE_PATH_PATTERN } from "../Config/AgentResourceConfig";
import type { SkillIssueCode } from "../Types/SkillIssueCode";

export class SkillResourcePathValidator
{
  static validate(path: string): SkillIssueCode | null
  {
    if (path.trim().length === 0) {
      return "resource_path_required";
    }

    if (path.length > MAX_SKILL_RESOURCE_PATH_LENGTH) {
      return "resource_path_too_long";
    }

    if (SkillResourcePathValidator.isAbsolute(path)) {
      return "resource_path_absolute";
    }

    if (path.includes("\\") || SkillResourcePathValidator.hasControlCharacter(path)) {
      return "resource_path_invalid";
    }

    const segments = path.split("/");

    if (segments.some((segment) => segment === "." || segment === "..")) {
      return "resource_path_traversal";
    }

    if (segments.some((segment) => segment.length === 0)) {
      return "resource_path_invalid";
    }

    if (!SKILL_RESOURCE_PATH_PATTERN.test(path)) {
      return "resource_path_invalid";
    }

    return null;
  }

  static isSafe(path: string): boolean
  {
    return SkillResourcePathValidator.validate(path) === null;
  }

  private static isAbsolute(path: string): boolean
  {
    return path.startsWith("/") || path.startsWith("~") || /^[A-Za-z]:/.test(path);
  }

  private static hasControlCharacter(path: string): boolean
  {
    for (const character of path) {
      if (character.charCodeAt(0) < 0x20 || character.charCodeAt(0) === 0x7f) {
        return true;
      }
    }

    return false;
  }
}
