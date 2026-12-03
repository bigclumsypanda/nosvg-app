import type { TFunction } from "i18next";
import { useCallback } from "react";

import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

export function useWorkspaceProjectSave(homeService: HomeService, t: TFunction): () => Promise<void>
{
  const { notify } = useNotifications();

  return useCallback(async (): Promise<void> => {
    try {
      if (homeService.projectFiles.canonicalPath() === null) {
        await homeService.projectFiles.saveProjectAs();
      } else {
        await homeService.projectFiles.saveProject();
      }
    } catch (error) {
      console.warn("[nosvg] workspace save failed", error);
      notify(t("home:dropFailed"), { tone: "error" });
    }
  }, [homeService, notify, t]);
}
