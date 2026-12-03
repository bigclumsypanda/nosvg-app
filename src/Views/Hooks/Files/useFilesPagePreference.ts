import { useCallback, useContext, useEffect, useRef, useState } from "react";

import { DEFAULT_FILES_PAGE_PREFERENCE } from "@/Application/Preferences/Config/FilesPagePreferenceConfig";
import type { FilesPagePreference } from "@/Application/Preferences/Interfaces/FilesPagePreference";
import { PreferencesContext } from "@/Views/Providers/Preferences/preferences-context";

export function useFilesPagePreference(): {
  readonly value: FilesPagePreference;
  readonly current: { readonly current: FilesPagePreference };
  readonly change: (patch: Partial<FilesPagePreference>) => void;
}
{
  const preferences = useContext(PreferencesContext);
  const [value, setValue] = useState(DEFAULT_FILES_PAGE_PREFERENCE);
  const current = useRef(value);
  const touched = useRef(false);

  useEffect(() => {
    if (preferences === null) {
      return;
    }

    void preferences.getFilesPage().then((stored) => {
      if (!touched.current) {
        current.current = stored;
        setValue(stored);
      }
    });
  }, [preferences]);

  const change = useCallback((patch: Partial<FilesPagePreference>): void => {
    const next = { ...current.current, ...patch };

    touched.current = true;
    current.current = next;
    setValue(next);

    void preferences?.setFilesPage(next).catch((error: unknown) => {
      console.warn("[nosvg] failed to persist the Files tab preference", error);
    });
  }, [preferences]);

  return { value, current, change };
}
