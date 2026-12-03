import type { ProjectAgentSettingsRepository } from "@/Application/Persistence/Interfaces/ProjectAgentSettingsRepository";

import { DEFAULT_INSTRUCTIONS } from "../Config/AgentResourceConfig";
import type { ProjectInstructions } from "../Interfaces/ProjectInstructions";
import { AgentResourceError } from "./AgentResourceError";
import { ProjectInstructionsValidator } from "./ProjectInstructionsValidator";

export class ProjectInstructionsStore
{
  private readonly repository: ProjectAgentSettingsRepository;
  private readonly now: () => string;

  constructor(repository: ProjectAgentSettingsRepository, now: () => string)
  {
    this.repository = repository;
    this.now = now;
  }

  async load(projectId: string): Promise<ProjectInstructions>
  {
    const record = await this.repository.get(projectId);

    if (record === null) {
      return DEFAULT_INSTRUCTIONS;
    }

    return {
      markdown: record.instructionsMarkdown,
      enabled: record.instructionsEnabled,
      updatedAt: record.updatedAt,
    };
  }

  async save(input: {
    readonly projectId: string;
    readonly markdown: string;
    readonly enabled: boolean;
  }): Promise<ProjectInstructions>
  {
    const issue = ProjectInstructionsValidator.validate(input.markdown);

    if (issue !== null) {
      throw new AgentResourceError("the project instructions are not valid", [issue]);
    }

    const at = this.now();

    await this.repository.save({
      projectId: input.projectId,
      instructionsMarkdown: input.markdown,
      instructionsEnabled: input.enabled,
      updatedAt: at,
    });

    return { markdown: input.markdown, enabled: input.enabled, updatedAt: at };
  }
}
