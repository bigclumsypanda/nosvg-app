import type { TextMeasureFont } from "@/Domain/Text/Interfaces/TextMeasureFont";
import type { TextMeasurer } from "@/Domain/Text/Interfaces/TextMeasurer";

import { TextHyphenation } from "./TextHyphenation";

export class CanvasTextMeasurer implements TextMeasurer
{
  private static shared: CanvasTextMeasurer | null = null;
  private context: CanvasRenderingContext2D | null | undefined;

  static instance(): CanvasTextMeasurer
  {
    CanvasTextMeasurer.shared ??= new CanvasTextMeasurer();

    return CanvasTextMeasurer.shared;
  }

  width(text: string, font: TextMeasureFont): number
  {
    const context = this.measuringContext();

    if (context === null) {
      return text.length * font.size * 0.5;
    }

    context.font = `${font.style} ${font.weight} ${font.size}px ${font.family}`;

    return context.measureText(text).width;
  }

  syllables(word: string): readonly string[]
  {
    return TextHyphenation.syllables(word);
  }

  private measuringContext(): CanvasRenderingContext2D | null
  {
    this.context ??= typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");

    return this.context;
  }
}
