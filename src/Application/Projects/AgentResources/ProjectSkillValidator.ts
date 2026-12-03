import { Utf8Text } from "@/Shared/Lib/Models/Utf8Text";
import {
  MAX_SKILL_BODY_LENGTH,
  MAX_SKILL_RESOURCE_BYTES,
  MAX_SKILL_RESOURCE_CONTENT_TYPE_LENGTH,
  MAX_SKILL_RESOURCE_COUNT,
  MAX_SKILL_RESOURCE_TOTAL_BYTES,
  SKILL_RESOURCE_CONTENT_TYPE_PATTERN,
} from "../Config/AgentResourceConfig";

import { MAX_SKILL_DESCRIPTION_LENGTH } from "../Config/AgentSkillConfig";
import type { ProjectSkillDraft } from "../Interfaces/ProjectSkillDraft";
import type { SkillIssue } from "../Interfaces/SkillIssue";
import { SkillNameValidator } from "../Skills/SkillNameValidator";
import { SkillResourcePathValidator } from "./SkillResourcePathValidator";

export class ProjectSkillValidator
{
  static validateDraft(draft: ProjectSkillDraft): readonly SkillIssue[]
  {
    const issues: SkillIssue[] = [...SkillNameValidator.validate(draft.name)];

    if (draft.description.trim().length === 0) {
      issues.push({ code: "description_required", severity: "error" });
    } else if (draft.description.length > MAX_SKILL_DESCRIPTION_LENGTH) {
      issues.push({ code: "description_too_long", severity: "error" });
    }

    if (draft.body.length > MAX_SKILL_BODY_LENGTH) {
      issues.push({ code: "body_too_long", severity: "error" });
    }

    if (draft.resources.length > MAX_SKILL_RESOURCE_COUNT) {
      issues.push({ code: "resources_too_many", severity: "error" });
    }

    const seenPaths = new Set<string>();
    let totalLength = 0;

    for (const resource of draft.resources) {
      const pathCode = SkillResourcePathValidator.validate(resource.path);

      if (pathCode !== null) {
        issues.push({ code: pathCode, severity: "error" });
      } else if (seenPaths.has(resource.path)) {
        issues.push({ code: "resource_path_duplicate", severity: "error" });
      } else {
        seenPaths.add(resource.path);
      }

      if (
        resource.contentType.length === 0
        || resource.contentType.length > MAX_SKILL_RESOURCE_CONTENT_TYPE_LENGTH
        || !SKILL_RESOURCE_CONTENT_TYPE_PATTERN.test(resource.contentType)
      ) {
        issues.push({ code: "resource_content_type_invalid", severity: "error" });
      }

      const contentBytes = Utf8Text.byteLength(resource.content);

      if (contentBytes > MAX_SKILL_RESOURCE_BYTES) {
        issues.push({ code: "resource_content_too_large", severity: "error" });
      }

      totalLength += contentBytes;
    }

    if (totalLength > MAX_SKILL_RESOURCE_TOTAL_BYTES) {
      issues.push({ code: "resources_total_too_large", severity: "error" });
    }

    return issues;
  }

  static hasErrors(issues: readonly SkillIssue[]): boolean
  {
    return issues.some((issue) => issue.severity === "error");
  }
}
