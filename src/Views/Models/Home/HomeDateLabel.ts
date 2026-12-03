import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";
import type { Language } from "@/Shared/Language/Types/Language";
import { DateTimeFormatter } from "@/Views/Translations";

export class HomeDateLabel
{
  static format(value: string | null, language: string): string | null
  {
    if (value === null) {
      return null;
    }

    const locale: Language = LanguageDetector.isSupported(language) ? language : "en";
    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : DateTimeFormatter.formatDateTime(date, locale);
  }
}
