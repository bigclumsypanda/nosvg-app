import type { TextMeasureFont } from "@/Domain/Text/Interfaces/TextMeasureFont";
import type { TextMeasurer } from "@/Domain/Text/Interfaces/TextMeasurer";

export class FixedAdvanceTextMeasurer implements TextMeasurer
{
  width(text: string, font: TextMeasureFont): number
  {
    return [...text].length * font.size * 0.5;
  }
}
