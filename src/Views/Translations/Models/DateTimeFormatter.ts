import type { Language } from "@/Shared/Language/Types/Language";

import { LANGUAGE_LOCALE_TAGS } from "../Config/LocaleTags";

export class DateTimeFormatter
{
  static localeTag(language: Language): string
  {
    return LANGUAGE_LOCALE_TAGS[language] ?? LANGUAGE_LOCALE_TAGS.en;
  }

  static formatTime(value: Date | number | string, language: Language, options: Intl.DateTimeFormatOptions = {}): string
  {
    return DateTimeFormatter.formatDateTime(value, language, { hour: "2-digit", minute: "2-digit", ...options });
  }

  static formatDateTime(value: Date | number | string, language: Language, options: Intl.DateTimeFormatOptions = {}): string
  {
    const date = value instanceof Date ? value : new Date(value);

    return new Intl.DateTimeFormat(DateTimeFormatter.localeTag(language), options).format(date);
  }
}
