import { describe, expect, it } from "vitest";

import type { SkillIssue } from "@/Application/Projects/Interfaces/SkillIssue";
import { SkillIssueVisibility } from "@/Views/Models/Projects/SkillIssueVisibility";

const ISSUES: readonly SkillIssue[] = [
  { code: "name_required", severity: "error" },
  { code: "description_too_long", severity: "error" },
  { code: "resource_path_required", severity: "error" },
];

const FRESH = { touched: new Set<never>(), submitted: false };

describe("SkillIssueVisibility", () => {
  it("hides required issues on a fresh form but shows format issues immediately", () => {
    expect(SkillIssueVisibility.forField(ISSUES, "name", FRESH)).toEqual([]);
    expect(SkillIssueVisibility.forField(ISSUES, "description", FRESH).map((issue) => issue.code)).toEqual(["description_too_long"]);
    expect(SkillIssueVisibility.forField(ISSUES, "resources", FRESH)).toEqual([]);
  });

  it("reveals required issues for a touched field only", () => {
    const state = { touched: new Set(["name"] as const), submitted: false };

    expect(SkillIssueVisibility.forField(ISSUES, "name", state).map((issue) => issue.code)).toEqual(["name_required"]);
    expect(SkillIssueVisibility.forField(ISSUES, "resources", state)).toEqual([]);
  });

  it("reveals everything after a save attempt and points at the first invalid field", () => {
    const state = { touched: new Set<never>(), submitted: true };

    expect(SkillIssueVisibility.forField(ISSUES, "resources", state)).toHaveLength(1);
    expect(SkillIssueVisibility.firstInvalidField(ISSUES)).toBe("name");
    expect(SkillIssueVisibility.firstInvalidField([])).toBeNull();
  });
});
