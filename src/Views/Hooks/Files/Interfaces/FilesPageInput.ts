import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { WorkspaceFilesController } from "./WorkspaceFilesController";

export interface FilesPageInput
{
  readonly workspaceFiles: WorkspaceFilesController;
  readonly project: ProjectFile | null;
  readonly activeFrameId: FrameId | null;
  readonly importFile: (frameId: FrameId, file: File, anchor: Point | null) => Promise<void>;
  readonly showCanvas: () => void;
  readonly projectFiles: OpenProjectFileService;
  readonly onVectorize?: (file: WorkspaceFile) => void;
}
