import type { ReactNode } from "react";

import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";

export interface PreferencesProviderProps
{
  readonly preferences: PreferencesService;
  readonly children: ReactNode;
}
