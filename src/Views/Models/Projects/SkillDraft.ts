import { DEFAULT_SKILL_RESOURCE_CONTENT_TYPE } from "@/Application/Projects/Config/AgentResourceConfig";
import type { ProjectSkillDraft } from "@/Application/Projects/Interfaces/ProjectSkillDraft";
import type { SkillIssue } from "@/Application/Projects/Interfaces/SkillIssue";

import type { SkillDraftState } from "./Interfaces/SkillDraftState";
import type { SkillResourceDraft } from "./Interfaces/SkillResourceDraft";

export class SkillDraft
{
  static empty(): SkillDraftState
  {
    return { previousName: null, name: "", description: "", body: "", enabled: true, resources: [] };
  }

  static newResource(): SkillResourceDraft
  {
    return { draftId: crypto.randomUUID(), path: "", contentType: DEFAULT_SKILL_RESOURCE_CONTENT_TYPE, content: "" };
  }

  static toSaveInput(draft: SkillDraftState): ProjectSkillDraft
  {
    return {
      ...(draft.previousName === null ? {} : { previousName: draft.previousName }),
      name: draft.name,
      description: draft.description,
      body: draft.body,
      enabled: draft.enabled,
      resources: draft.resources.map(({ draftId: _draftId, ...resource }) => resource),
    };
  }

  static issueKey(issue: SkillIssue): string
  {
    return `project:skillIssues.${issue.code}`;
  }
}
