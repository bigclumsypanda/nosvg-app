import { createContext, useContext } from "react";

import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";

export const PreferencesContext = createContext<PreferencesService | null>(null);

export function usePreferences(): PreferencesService
{
  const context = useContext(PreferencesContext);

  if (context === null) {
    throw new Error("usePreferences must be used inside PreferencesProvider");
  }

  return context;
}
