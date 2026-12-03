import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";

export class MemoryProjectAccessor implements ProjectFileAccessor
{
  project: ProjectFile = ProjectFileFactory.create({ name: "Refs" });
  readonly commits: string[] = [];

  get(): ProjectFile
  {
    return this.project;
  }

  update(next: ProjectFile, summary: string): void
  {
    this.project = next;
    this.commits.push(summary);
  }
}
