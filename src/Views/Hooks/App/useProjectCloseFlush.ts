import { useEffect } from "react";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";

export function useProjectCloseFlush(bridge: NativeBridge, projectFiles: OpenProjectFileService): void
{
  useEffect(() => {
    if (bridge.listenForCloseRequested === undefined) {
      return;
    }

    let disposed = false;
    let unsubscribe: (() => void) | null = null;

    void bridge
      .listenForCloseRequested(async () => {
        try {
          await projectFiles.flushAutosave();
        } catch (error) {
          console.warn("[nosvg] close-time autosave flush failed:", error instanceof Error ? error.message : String(error));
        }
      })
      .then((cleanup) => {
        if (disposed) {
          cleanup();
        } else {
          unsubscribe = cleanup;
        }
      });

    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, [bridge, projectFiles]);
}
