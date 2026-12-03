import type { ProjectFileService } from "../Interfaces/ProjectFileService";

export class ProjectSaveClock
{
  private readonly savedAt = new Map<string, Date>();

  constructor(projectFiles: Pick<ProjectFileService, "subscribe">, now: () => Date = () => new Date())
  {
    projectFiles.subscribe((event) => {
      if (event.type === "project-persisted" && event.path !== null) {
        this.savedAt.set(event.path, now());
      }
    });
  }

  lastSaved(path: string): Date | null
  {
    return this.savedAt.get(path) ?? null;
  }
}
