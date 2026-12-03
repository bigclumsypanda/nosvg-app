import type { Language } from "@/Shared/Language/Types/Language";

import { KILOBYTE, MEGABYTE } from "../Config/ByteSizeConfig";
import { DateTimeFormatter } from "./DateTimeFormatter";

export class ByteSizeFormatter
{
  static format(bytes: number, language: Language): string
  {
    const locale = DateTimeFormatter.localeTag(language);

    if (bytes >= MEGABYTE) {
      return new Intl.NumberFormat(locale, { style: "unit", unit: "megabyte", maximumFractionDigits: 1 }).format(bytes / MEGABYTE);
    }

    return new Intl.NumberFormat(locale, { style: "unit", unit: "kilobyte", maximumFractionDigits: 0 }).format(Math.max(1, Math.round(bytes / KILOBYTE)));
  }
}
