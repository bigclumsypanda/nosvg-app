import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { APP_UPDATE_CONFIG } from "@/Application/Updates/Config/AppUpdateConfig";
import type { AppUpdateState } from "@/Application/Updates/Types/AppUpdateState";

import { useNotifications } from "../Notifications/notifications-context";
import { AppUpdatesContext } from "./app-updates-context";
import { APP_UPDATES_PROVIDER_CONFIG } from "./Config/AppUpdatesProviderConfig";
import type { AppUpdatesProviderProps } from "./Interfaces/AppUpdatesProviderProps";

export function AppUpdatesProvider({ service, browser, children }: AppUpdatesProviderProps)
{
  const { t } = useTranslation("app");
  const { notify } = useNotifications();

  useEffect(() => service.start(), [service]);

  useEffect(() => {
    let previous: AppUpdateState = service.getSnapshot().state;
    const offered = new Set<string>();

    const offer = (key: string, message: string, label: string, onClick: () => void): void => {
      if (offered.has(key)) {
        return;
      }

      offered.add(key);
      notify(message, { tone: "info", durationMs: APP_UPDATES_PROVIDER_CONFIG.offerToastMs, action: { label, onClick } });
    };

    return service.subscribe(() => {
      const { state, automatic } = service.getSnapshot();
      const before = previous;

      previous = state;

      if (state.phase === "ready" && before.phase === "downloading") {
        offer(`ready:${state.release.version}`, t("updates.readyToast", { version: state.release.version }), t("updates.actions.install"), () => void service.install());

        return;
      }

      if (state.phase !== "available" || before.phase !== "checking") {
        return;
      }

      const { version, installMode } = state.release;

      if (installMode === "manual") {
        offer(`available:${version}`, t("updates.availableToast", { version }), t("updates.actions.releasePage"), () => void browser.openExternalUrl(APP_UPDATE_CONFIG.releasePageUrl));
      } else if (!automatic) {
        offer(`available:${version}`, t("updates.availableToast", { version }), t("updates.actions.download"), () => void service.download());
      }
    });
  }, [browser, notify, service, t]);

  return <AppUpdatesContext.Provider value={service}>{children}</AppUpdatesContext.Provider>;
}
