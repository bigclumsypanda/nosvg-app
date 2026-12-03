import { CANVAS_RENDER_CONFIG } from "./Config/CanvasRenderConfig";

export class CanvasLabelWidths
{
  private static readonly widths = new Map<string, number>();

  static of(context: CanvasRenderingContext2D, name: string): number
  {
    const known = CanvasLabelWidths.widths.get(name);

    if (known !== undefined) {
      return known;
    }

    context.font = CANVAS_RENDER_CONFIG.labelFont;
    const width = context.measureText(name).width;

    if (CanvasLabelWidths.widths.size >= CANVAS_RENDER_CONFIG.labelWidthCacheLimit) {
      CanvasLabelWidths.widths.clear();
    }

    CanvasLabelWidths.widths.set(name, width);

    return width;
  }
}
