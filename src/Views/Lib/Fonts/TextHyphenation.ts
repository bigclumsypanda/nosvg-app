import { hyphenateSync as hyphenateEnglish } from "hyphen/en-us";
import { hyphenateSync as hyphenateRussian } from "hyphen/ru";
import { hyphenateSync as hyphenateUkrainian } from "hyphen/uk";

import { HYPHENATION_SCRIPTS } from "./Config/HyphenationConfig";

export class TextHyphenation
{
  static syllables(word: string): readonly string[]
  {
    const hyphenate = TextHyphenation.patternsFor(word);

    if (hyphenate === null) {
      return [word];
    }

    return hyphenate(word, { hyphenChar: HYPHENATION_SCRIPTS.softHyphen }).split(HYPHENATION_SCRIPTS.softHyphen);
  }

  private static patternsFor(word: string): ((text: string, options: { hyphenChar: string }) => string) | null
  {
    if (HYPHENATION_SCRIPTS.cyrillic.test(word)) {
      return HYPHENATION_SCRIPTS.russianOnly.test(word) ? hyphenateRussian : hyphenateUkrainian;
    }

    return HYPHENATION_SCRIPTS.latin.test(word) ? hyphenateEnglish : null;
  }
}
