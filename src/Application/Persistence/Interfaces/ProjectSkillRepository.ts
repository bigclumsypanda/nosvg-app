import type { ProjectSkillRecord } from "./ProjectSkillRecord";
import type { ProjectSkillResourceInput } from "./ProjectSkillResourceInput";
import type { ProjectSkillSaveInput } from "./ProjectSkillSaveInput";

export interface ProjectSkillRepository
{
  list(projectId: string): Promise<readonly ProjectSkillRecord[]>;
  listEnabled(projectId: string): Promise<readonly ProjectSkillRecord[]>;
  get(projectId: string, name: string): Promise<ProjectSkillRecord | null>;
  getById(id: string): Promise<ProjectSkillRecord | null>;
  count(projectId: string): Promise<number>;
  save(input: ProjectSkillSaveInput, resources: readonly ProjectSkillResourceInput[]): Promise<void>;
  setEnabled(projectId: string, name: string, enabled: boolean, at: string): Promise<void>;
  delete(projectId: string, name: string): Promise<void>;
  isLibraryEnabled(projectId: string): Promise<boolean>;
  setLibraryEnabled(projectId: string, enabled: boolean, at: string): Promise<void>;
}
