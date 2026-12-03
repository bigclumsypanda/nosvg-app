import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";
import type { Language } from "@/Shared/Language/Types/Language";

import type { InitialPreferences } from "../Interfaces/InitialPreferences";
import type { PreferencesService } from "../Interfaces/PreferencesService";

export class InitialPreferencesLoader
{
  static async load(preferences: PreferencesService, detectLanguage: () => Language = () => LanguageDetector.detectInitial()): Promise<InitialPreferences>
  {
    const [locale, themeMode, interfaceScale] = await Promise.all([
      preferences.getLocale(),
      preferences.getThemeMode(),
      preferences.getInterfaceScale(),
    ]);

    return {
      locale: locale ?? detectLanguage(),
      themeMode,
      interfaceScale,
    };
  }
}
