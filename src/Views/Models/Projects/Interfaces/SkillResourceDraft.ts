import type { ProjectSkillResourceInput } from "@/Application/Projects/Interfaces/ProjectSkillResourceInput";

export interface SkillResourceDraft extends ProjectSkillResourceInput
{
  readonly draftId: string;
}
