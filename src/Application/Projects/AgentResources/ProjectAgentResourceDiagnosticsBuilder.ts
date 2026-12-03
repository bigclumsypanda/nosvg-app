import type { ProjectSkillRepository } from "@/Application/Persistence/Interfaces/ProjectSkillRepository";

import type { InvalidProjectSkill } from "../Interfaces/InvalidProjectSkill";
import type { ProjectAgentResourceDiagnostics } from "../Interfaces/ProjectAgentResourceDiagnostics";
import { ProjectInstructionsStore } from "./ProjectInstructionsStore";
import { ProjectSkillValidator } from "./ProjectSkillValidator";

export class ProjectAgentResourceDiagnosticsBuilder
{
  private readonly instructions: ProjectInstructionsStore;
  private readonly skills: ProjectSkillRepository;

  constructor(instructions: ProjectInstructionsStore, skills: ProjectSkillRepository)
  {
    this.instructions = instructions;
    this.skills = skills;
  }

  async build(projectId: string): Promise<ProjectAgentResourceDiagnostics>
  {
    const [instructions, records, libraryEnabled] = await Promise.all([
      this.instructions.load(projectId),
      this.skills.list(projectId),
      this.skills.isLibraryEnabled(projectId),
    ]);

    const invalidSkills: InvalidProjectSkill[] = [];
    let enabledSkillCount = 0;

    for (const record of records) {
      if (record.enabled) {
        enabledSkillCount += 1;
      }

      const issues = ProjectSkillValidator.validateDraft({
        name: record.name,
        description: record.description,
        body: record.bodyMarkdown,
        enabled: record.enabled,
        resources: [],
      });

      if (ProjectSkillValidator.hasErrors(issues)) {
        invalidSkills.push({ name: record.name, issues });
      }
    }

    return {
      instructionsConfigured: instructions.markdown.length > 0,
      instructionsEnabled: instructions.enabled,
      instructionsLength: instructions.markdown.length,
      skillCount: records.length,
      enabledSkillCount,
      skillToolsAvailable: libraryEnabled && enabledSkillCount > 0,
      invalidSkills,
    };
  }
}
