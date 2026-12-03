import { useMemo } from "react";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";

export function useProjectFileAccessor(projectFiles: OpenProjectFileService, enabled: boolean): ProjectFileAccessor | null
{
  return useMemo(() => {
    if (!enabled) {
      return null;
    }

    return {
      get: () => {
        const coordinator = projectFiles.coordinator();

        if (coordinator === null) {
          throw new Error("no open project");
        }

        return coordinator.state;
      },
      update: (next, summary, scope) => {
        const coordinator = projectFiles.coordinator();

        if (coordinator === null) {
          throw new Error("no open project");
        }

        coordinator.commitMetadata(next, summary, scope);
      },
    };
  }, [enabled, projectFiles]);
}
