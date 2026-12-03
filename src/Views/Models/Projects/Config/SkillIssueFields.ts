import type { SkillIssueCode } from "@/Application/Projects/Types/SkillIssueCode";

import type { SkillDraftField } from "../Types/SkillDraftField";

export const SKILL_ISSUE_FIELDS = {
  name_required: "name",
  name_too_long: "name",
  name_invalid_characters: "name",
  name_leading_hyphen: "name",
  name_trailing_hyphen: "name",
  name_consecutive_hyphens: "name",
  name_reserved: "name",
  name_conflict: "name",
  name_mismatch: "name",
  description_required: "description",
  description_too_long: "description",
  frontmatter_missing: "body",
  frontmatter_unterminated: "body",
  frontmatter_unknown_field: "body",
  frontmatter_duplicate_field: "body",
  frontmatter_malformed_line: "body",
  frontmatter_name_missing: "body",
  body_too_long: "body",
  instructions_too_long: "body",
  resource_path_required: "resources",
  resource_path_too_long: "resources",
  resource_path_invalid: "resources",
  resource_path_absolute: "resources",
  resource_path_traversal: "resources",
  resource_path_duplicate: "resources",
  resource_content_type_invalid: "resources",
  resource_content_too_large: "resources",
  resources_too_many: "resources",
  resources_total_too_large: "resources",
} satisfies Record<SkillIssueCode, SkillDraftField>;

export const SKILL_REQUIRED_ISSUES: ReadonlySet<SkillIssueCode> = new Set(["name_required", "description_required", "resource_path_required"]);
