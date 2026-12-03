import { useContext, useEffect, useMemo } from "react";

import { DEFAULT_AGENT_NOTIFICATIONS_PREFERENCE } from "@/Application/Preferences/Config/AgentNotificationsPreferenceConfig";
import { Toaster } from "@/Views/Components/Ui/sonner";
import { CompletionChimePlayer } from "@/Views/Lib/Audio/CompletionChimePlayer";

import { PreferencesContext } from "../Preferences/preferences-context";
import type { NotificationsContextValue } from "./Interfaces/NotificationsContextValue";
import type { NotificationsProviderProps } from "./Interfaces/NotificationsProviderProps";
import { notifyWithSonner } from "./Models/notifyWithSonner";
import { NotificationsContext } from "./notifications-context";

export function NotificationsProvider({ children }: NotificationsProviderProps)
{
  const preferences = useContext(PreferencesContext);
  const chime = useMemo(() => CompletionChimePlayer.create(), []);

  useEffect(() => chime.unlockOnGesture(), [chime]);

  const value = useMemo<NotificationsContextValue>(() => ({
    notify: (message, options) => {
      notifyWithSonner(message, options);

      if (options?.completion !== true || preferences === null) {
        return;
      }

      void preferences.getAgentNotifications().catch(() => DEFAULT_AGENT_NOTIFICATIONS_PREFERENCE).then((settings) => {
        if (settings.enabled && settings.sound) {
          chime.play(options.tone === "error" ? "error" : "finished");
        }
      });
    },
  }), [chime, preferences]);

  return (
    <NotificationsContext.Provider value={value}>
      {children}
      <Toaster position="bottom-right" closeButton={true} />
    </NotificationsContext.Provider>
  );
}
