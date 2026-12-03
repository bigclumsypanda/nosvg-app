import type { ProjectAgentSettingsRecord } from "@/Application/Persistence/Interfaces/ProjectAgentSettingsRecord";
import type { ProjectAgentSettingsRepository } from "@/Application/Persistence/Interfaces/ProjectAgentSettingsRepository";
import type { ProjectAgentSettingsSaveInput } from "@/Application/Persistence/Interfaces/ProjectAgentSettingsSaveInput";

import type { ProjectFileAccessor } from "../Interfaces/ProjectFileAccessor";

export class FileProjectInstructionsRepository implements ProjectAgentSettingsRepository
{
  private readonly accessor: ProjectFileAccessor;

  constructor(accessor: ProjectFileAccessor)
  {
    this.accessor = accessor;
  }

  get(projectId: string): Promise<ProjectAgentSettingsRecord | null>
  {
    const project = this.accessor.get();

    if (project.id !== projectId) {
      return Promise.resolve(null);
    }

    return Promise.resolve({
      instructionsEnabled: project.agentConfiguration.instructions.enabled,
      instructionsMarkdown: project.agentConfiguration.instructions.markdown,
      projectId,
      updatedAt: project.agentConfiguration.instructions.updatedAt,
    });
  }

  save(input: ProjectAgentSettingsSaveInput): Promise<void>
  {
    const project = this.accessor.get();

    if (project.id !== input.projectId) {
      return Promise.reject(new Error("project identity does not match the open project file"));
    }

    this.accessor.update(
      {
        ...project,
        agentConfiguration: {
          ...project.agentConfiguration,
          instructions: {
            enabled: input.instructionsEnabled,
            markdown: input.instructionsMarkdown,
            updatedAt: input.updatedAt,
          },
        },
        updatedAt: input.updatedAt,
      },
      "Update project instructions",
      "agent:instructions",
    );

    return Promise.resolve();
  }
}
