import { useCallback, useContext, useEffect, useRef, useState } from "react";

import { DEFAULT_SIDE_RAIL_PREFERENCE } from "@/Application/Preferences/Config/SideRailPreferenceConfig";
import type { AppRailMode } from "@/Views/Models/App/Interfaces/AppRailMode";
import { PreferencesContext } from "@/Views/Providers/Preferences/preferences-context";

export function useSideRailMode(): AppRailMode
{
  const preferences = useContext(PreferencesContext);
  const [compact, setCompact] = useState(DEFAULT_SIDE_RAIL_PREFERENCE.compact);
  const touched = useRef(false);

  useEffect(() => {
    if (preferences === null) {
      return;
    }

    void preferences.getSideRail().then((stored) => {
      if (!touched.current) {
        setCompact(stored.compact);
      }
    });
  }, [preferences]);

  const onCompactChange = useCallback((next: boolean): void => {
    touched.current = true;
    setCompact(next);

    void preferences?.setSideRail({ compact: next }).catch((error: unknown) => {
      console.warn("[nosvg] failed to persist the side rail preference", error);
    });
  }, [preferences]);

  return { compact, onCompactChange };
}
