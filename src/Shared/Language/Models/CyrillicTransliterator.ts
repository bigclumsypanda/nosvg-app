import { CYRILLIC_TRANSLITERATION } from "../Config/CyrillicTransliteration";

export class CyrillicTransliterator
{
  static transliterate(value: string): string
  {
    return [...value]
      .map((letter) => {
        const lower = letter.toLowerCase();
        const latin = CYRILLIC_TRANSLITERATION.get(lower);

        if (latin === undefined) {
          return letter;
        }

        return letter === lower ? latin : latin.charAt(0).toUpperCase() + latin.slice(1);
      })
      .join("");
  }
}
