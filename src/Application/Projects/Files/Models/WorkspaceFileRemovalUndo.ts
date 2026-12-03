import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { ProjectTransactionCoordinator } from "../../ProjectFiles/Models/ProjectTransactionCoordinator";
import type { WorkspaceFileService } from "./WorkspaceFileService";

export class WorkspaceFileRemovalUndo
{
  static bind(current: () => ProjectTransactionCoordinator | null, service: WorkspaceFileService, files: readonly WorkspaceFile[]): () => void
  {
    const coordinator = current();
    const revision = coordinator?.revision;

    return () => {
      if (coordinator === null || current() !== coordinator) {
        return;
      }

      if (coordinator.revision === revision && coordinator.canUndo) {
        coordinator.undo();

        return;
      }

      service.restore(files);
    };
  }
}
