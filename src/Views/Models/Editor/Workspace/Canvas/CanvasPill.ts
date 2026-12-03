import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { CanvasOverlayRenderer } from "./CanvasOverlayRenderer";
import { CANVAS_OVERLAY_PALETTE } from "./Config/CanvasOverlayPalette";
import { CANVAS_RENDER_CONFIG } from "./Config/CanvasRenderConfig";

export class CanvasPill
{
  static draw(context: CanvasRenderingContext2D, input: { readonly center: Point; readonly text: string; readonly fill: string; readonly height: number }): void
  {
    const width = context.measureText(input.text).width + CANVAS_RENDER_CONFIG.badgePaddingX * 2;
    const box = { x: input.center.x - width / 2, y: input.center.y - input.height / 2, width, height: input.height };

    context.fillStyle = input.fill;
    CanvasOverlayRenderer.fillRoundedRect(context, box, 3);
    context.fillStyle = CANVAS_OVERLAY_PALETTE.labelText;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(input.text, input.center.x, input.center.y + 0.5);
    context.textAlign = "start";
  }
}
