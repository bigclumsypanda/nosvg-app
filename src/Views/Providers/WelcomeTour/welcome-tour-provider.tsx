import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { WelcomeTourDialog } from "@/Views/Containers/App/WelcomeTourDialog";
import { WELCOME_TOUR_VERSION } from "@/Views/Models/App/Config/WelcomeTourConfig";
import { PersistenceContext } from "@/Views/Providers/Persistence/persistence-context";
import { PreferencesContext } from "@/Views/Providers/Preferences/preferences-context";

import type { WelcomeTourProviderProps } from "./Interfaces/WelcomeTourProviderProps";
import { WelcomeTourContext } from "./welcome-tour-context";

export function WelcomeTourProvider({ children }: WelcomeTourProviderProps)
{
  const preferences = useContext(PreferencesContext);
  const store = useContext(PersistenceContext)?.state.kind ?? "ready";
  const decided = useRef(false);
  const [open, setOpen] = useState(false);
  const [opening, setOpening] = useState(0);

  useEffect(() => {
    if (preferences === null || decided.current) {
      return;
    }

    if (store === "unavailable") {
      return;
    }

    decided.current = true;

    void Promise.all([preferences.getLoadState(), preferences.getOnboarding()])
      .then(([state, onboarding]) => {
        if (state.status !== "unavailable" && onboarding.welcomeTour < WELCOME_TOUR_VERSION) {
          setOpen(true);
        }
      })
      .catch(() => undefined);
  }, [preferences, store]);

  const show = useCallback(() => {
    setOpening((count) => count + 1);
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    setOpen(false);

    if (preferences !== null) {
      preferences
        .getOnboarding()
        .then((onboarding) => preferences.setOnboarding({ ...onboarding, welcomeTour: WELCOME_TOUR_VERSION }))
        .catch((error: unknown) => console.warn("The welcome tour could not be marked as seen", error));
    }
  }, [preferences]);

  const value = useMemo(() => ({ open: show }), [show]);

  return (
    <WelcomeTourContext.Provider value={value}>
      {children}
      <WelcomeTourDialog key={opening} open={open} onClose={close} />
    </WelcomeTourContext.Provider>
  );
}
