import i18n, { type i18n as I18nInstance } from "i18next";
import { initReactI18next } from "react-i18next";

import { DEFAULT_LANGUAGE } from "@/Shared/Language/Config/SupportedLanguages";
import type { Language } from "@/Shared/Language/Types/Language";
import { NAMESPACES, RESOURCES } from "@/Views/Translations/Locales";

import { DEFAULT_NAMESPACE } from "../Config/I18nDefaults";

export class I18nInitializer
{
  static setup(language: Language = DEFAULT_LANGUAGE): I18nInstance
  {
    let missingKeyOptions: {
      saveMissing: boolean;
      missingKeyHandler?: (lngs: readonly string[], namespace: string, key: string) => void;
      appendNamespaceToMissingKey?: boolean;
    } = { saveMissing: false };

    if (import.meta.env.DEV) {
      missingKeyOptions = {
        saveMissing: true,
        missingKeyHandler: (lngs: readonly string[], namespace: string, key: string) => I18nInitializer.logMissingKey(lngs, namespace, key),
        appendNamespaceToMissingKey: true,
      };
    }

    void i18n.use(initReactI18next).init({
      resources: RESOURCES,
      lng: language,
      fallbackLng: DEFAULT_LANGUAGE,
      defaultNS: DEFAULT_NAMESPACE,
      ns: [...NAMESPACES],
      interpolation: { escapeValue: false },
      // i18next 26 removed `initImmediate`; `initAsync: false` keeps the synchronous init the setup relies on.
      initAsync: false,
      returnNull: false,
      ...missingKeyOptions,
    });

    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
    }

    return i18n;
  }

  static async apply(language: Language): Promise<void>
  {
    await i18n.changeLanguage(language);

    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
    }
  }

  private static logMissingKey(lngs: readonly string[], namespace: string, key: string): void
  {
    console.error(
      `[nosvg:i18n] missing translation key "${namespace}:${key}" `
        + `(languages: ${lngs.join(", ")}). Add it to `
        + `src/Views/Translations/Locales/en.`,
    );
  }
}
