import { TEXT_BOX_DEFAULTS } from "../Config/TextBoxConfig";
import type { TextLine } from "../Interfaces/TextLine";
import type { TextLinePiece } from "../Interfaces/TextLinePiece";
import type { TextMeasureFont } from "../Interfaces/TextMeasureFont";
import type { TextMeasurer } from "../Interfaces/TextMeasurer";
import type { TextWordSplit } from "../Interfaces/TextWordSplit";
import type { TextWrapSettings } from "../Interfaces/TextWrapSettings";

export class TextLineWrapper
{
  private readonly measurer: TextMeasurer;
  private readonly font: TextMeasureFont;

  constructor(measurer: TextMeasurer, font: TextMeasureFont)
  {
    this.measurer = measurer;
    this.font = font;
  }

  wrap(paragraphs: readonly string[], settings: TextWrapSettings): readonly TextLine[]
  {
    const lines: TextLine[] = [];
    let row = 0;

    for (const paragraph of paragraphs) {
      const pieces = settings.width === null || paragraph.length === 0 ? [{ text: paragraph, hyphenated: false }] : this.breakParagraph(paragraph, settings);

      for (const [index, piece] of pieces.entries()) {
        if (piece.text.length > 0) {
          lines.push({ text: piece.text, hyphenated: piece.hyphenated, baseline: settings.firstBaseline + row * settings.lineHeight, wrapped: index > 0 });
        }

        row += 1;
      }
    }

    return lines;
  }

  measure(text: string): number
  {
    return this.measurer.width(text, this.font) + this.font.letterSpacing * [...text].length;
  }

  private breakParagraph(paragraph: string, settings: TextWrapSettings): readonly TextLinePiece[]
  {
    const width = settings.width ?? Number.POSITIVE_INFINITY;
    const lines: TextLinePiece[] = [];
    const words = paragraph.split(" ");
    let current = "";

    for (let word = words.shift(); word !== undefined; word = words.shift()) {
      const candidate = current.length === 0 ? word : `${current} ${word}`;

      if (this.measure(candidate) <= width) {
        current = candidate;
        continue;
      }

      const split = settings.hyphenate ? this.splitToFit(current, word, width) : null;

      if (split !== null) {
        lines.push({ text: split.line, hyphenated: true });
        current = "";
        words.unshift(split.rest);
        continue;
      }

      if (current.length === 0) {
        current = word;
        continue;
      }

      lines.push({ text: current, hyphenated: false });
      current = "";
      words.unshift(word);
    }

    lines.push({ text: current, hyphenated: false });

    return lines;
  }

  private splitToFit(current: string, word: string, width: number): TextWordSplit | null
  {
    const syllables = this.measurer.syllables?.(word) ?? [word];

    for (let count = syllables.length - 1; count > 0; count -= 1) {
      const head = `${syllables.slice(0, count).join("")}${TEXT_BOX_DEFAULTS.hyphen}`;
      const line = current.length === 0 ? head : `${current} ${head}`;

      if (this.measure(line) <= width) {
        return { line, rest: syllables.slice(count).join("") };
      }
    }

    return null;
  }
}
