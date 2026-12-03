import type { Language } from "@/Shared/Language/Types/Language";

import { DateTimeFormatter } from "./DateTimeFormatter";

export class TokenCountFormatter
{
  static compact(value: number, language: Language): string
  {
    return new Intl.NumberFormat(DateTimeFormatter.localeTag(language), { notation: "compact", maximumFractionDigits: 1 }).format(value);
  }
}
