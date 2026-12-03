import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export interface ProjectSortingLayersSectionProps
{
  readonly projectFile: ProjectFile;
  readonly projectFiles: OpenProjectFileService;
  readonly onProjectChange: (project: ProjectFile) => void;
  readonly onNotice: (message: string | null) => void;
  readonly onError: (message: string | null) => void;
}
