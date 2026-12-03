import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export interface ProjectFileAccessor
{
  get(): ProjectFile;
  update(next: ProjectFile, summary: string, scope: string): void;
}
