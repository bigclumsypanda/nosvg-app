import type { ProjectAgentSettingsRecord } from "./ProjectAgentSettingsRecord";
import type { ProjectAgentSettingsSaveInput } from "./ProjectAgentSettingsSaveInput";

export interface ProjectAgentSettingsRepository
{
  get(projectId: string): Promise<ProjectAgentSettingsRecord | null>;
  save(input: ProjectAgentSettingsSaveInput): Promise<void>;
}
