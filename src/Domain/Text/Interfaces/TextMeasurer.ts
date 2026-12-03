import type { TextMeasureFont } from "./TextMeasureFont";

export interface TextMeasurer
{
  width(text: string, font: TextMeasureFont): number;
  syllables?(word: string): readonly string[];
}
