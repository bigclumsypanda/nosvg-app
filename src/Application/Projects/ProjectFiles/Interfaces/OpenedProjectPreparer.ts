import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export interface OpenedProjectPreparer
{
  prepare(project: ProjectFile): Promise<ProjectFile>;
}
