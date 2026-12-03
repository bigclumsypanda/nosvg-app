import type { Language } from "@/Shared/Language/Types/Language";

import type { ThemeMode } from "../Types/ThemeMode";

export interface InitialPreferences
{
  readonly locale: Language;
  readonly themeMode: ThemeMode;
  readonly interfaceScale: number;
}
