import { useCallback, useState } from "react";

import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import { APP_UPDATE_CONFIG } from "@/Application/Updates/Config/AppUpdateConfig";
import type { AppUpdateActions } from "@/Views/Models/Updates/Interfaces/AppUpdateActions";
import type { AppUpdateAction } from "@/Views/Models/Updates/Types/AppUpdateAction";
import { useAppUpdates } from "@/Views/Providers/Updates/app-updates-context";

export function useAppUpdateActions(browser: Pick<OAuthLoopbackPort, "openExternalUrl">): AppUpdateActions
{
  const updates = useAppUpdates();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const openLink = useCallback((url: string): void => {
    setFailedUrl(null);
    void browser.openExternalUrl(url).catch(() => setFailedUrl(url));
  }, [browser]);

  const run = useCallback((action: AppUpdateAction): void => {
    switch (action) {
      case "check":
        void updates?.check();

        return;

      case "download":
        void updates?.download();

        return;

      case "install":
        void updates?.install();

        return;

      case "releasePage":
        openLink(APP_UPDATE_CONFIG.releasePageUrl);

        return;

      default:
        action satisfies never;
    }
  }, [openLink, updates]);

  return { run, openLink, failedUrl };
}
