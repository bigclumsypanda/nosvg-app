import type { ReactNode } from "react";

import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import type { ThemeMode } from "@/Application/Preferences/Types/ThemeMode";

export interface ThemeProviderProps
{
  readonly preferences: PreferencesService;
  readonly initialMode: ThemeMode;
  readonly children: ReactNode;
}
