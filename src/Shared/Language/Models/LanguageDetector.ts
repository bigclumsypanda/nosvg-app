import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGE_SET } from "../Config/SupportedLanguages";
import type { Language } from "../Types/Language";

export class LanguageDetector
{
  static isSupported(value: unknown): value is Language
  {
    return typeof value === "string" && SUPPORTED_LANGUAGE_SET.has(value);
  }

  static detectInitial(navigatorLanguage?: string): Language
  {
    const runtimeLanguage = typeof navigator === "undefined" ? undefined : navigator.language;
    const tag = navigatorLanguage ?? runtimeLanguage ?? DEFAULT_LANGUAGE;
    const primary = tag.split("-")[0]?.toLowerCase();

    return LanguageDetector.isSupported(primary) ? primary : DEFAULT_LANGUAGE;
  }
}
