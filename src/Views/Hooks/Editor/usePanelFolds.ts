import { useCallback, useContext, useEffect, useRef, useState } from "react";

import { DEFAULT_PANEL_FOLDS_PREFERENCE } from "@/Application/Preferences/Config/PanelFoldsPreferenceConfig";
import type { PanelFoldsPreference } from "@/Application/Preferences/Interfaces/PanelFoldsPreference";
import type { EditorFoldablePanel } from "@/Views/Models/Editor/Layout/Types/EditorFoldablePanel";
import { PreferencesContext } from "@/Views/Providers/Preferences/preferences-context";

export function usePanelFolds(): {
  readonly folds: PanelFoldsPreference;
  readonly setFolded: (panel: EditorFoldablePanel, folded: boolean) => void;
}
{
  const preferences = useContext(PreferencesContext);
  const [folds, setFolds] = useState(DEFAULT_PANEL_FOLDS_PREFERENCE);
  const current = useRef(folds);
  const touched = useRef(false);

  useEffect(() => {
    if (preferences === null) {
      return;
    }

    void preferences.getPanelFolds().then((stored) => {
      if (!touched.current) {
        current.current = stored;
        setFolds(stored);
      }
    });
  }, [preferences]);

  const setFolded = useCallback((panel: EditorFoldablePanel, folded: boolean): void => {
    const next = { ...current.current, [panel]: folded };

    touched.current = true;
    current.current = next;
    setFolds(next);

    void preferences?.setPanelFolds(next).catch((error: unknown) => {
      console.warn("[nosvg] failed to persist the folded panels", error);
    });
  }, [preferences]);

  return { folds, setFolded };
}
