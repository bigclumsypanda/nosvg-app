import { DRAWING_SWATCH_PATTERNS } from "../Config/DrawingPalette";

export class DrawingPaintSwatch
{
  static background(value: string | undefined): string
  {
    if (value === undefined || value === "none") {
      return DRAWING_SWATCH_PATTERNS.none;
    }

    return value.startsWith("url(") ? DRAWING_SWATCH_PATTERNS.gradient : value;
  }
}
