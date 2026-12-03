import { useEffect, useRef } from "react";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { Transition } from "@/Views/Layouts/Shell/Interfaces/Transition";
import { useAppUpdates } from "@/Views/Providers/Updates/app-updates-context";

export function useAppUpdateInstallGuard(requestTransition: (transition: Transition) => Promise<boolean>, projectFiles: OpenProjectFileService): void
{
  const updates = useAppUpdates();
  const prepareRef = useRef((): Promise<boolean> => Promise.resolve(false));

  useEffect(() => {
    prepareRef.current = async (): Promise<boolean> => {
      if (!(await requestTransition({ nextSession: null, section: "home" }))) {
        return false;
      }

      try {
        await projectFiles.flushAutosave();
      } catch (error) {
        console.warn("[nosvg] autosave flush before the update restart failed:", error instanceof Error ? error.message : String(error));
      }

      return true;
    };
  }, [projectFiles, requestTransition]);

  useEffect(() => updates?.setInstallGuard(() => prepareRef.current()), [updates]);
}
