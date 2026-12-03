import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { CANVAS_LAYER_CONFIG } from "./Config/CanvasLayerConfig";
import type { LayerContourPart } from "./Interfaces/LayerContourPart";

export class LayerContourHitTest
{
  private static context: CanvasRenderingContext2D | null | undefined;

  static covers(parts: readonly LayerContourPart[] | null, point: Point): boolean
  {
    const context = LayerContourHitTest.probe();

    if (parts === null || context === null) {
      return false;
    }

    return parts.some((part) => {
      if (!part.clips.every((clip) => context.isPointInPath(clip, point.x, point.y))) {
        return false;
      }

      if (part.filled && context.isPointInPath(part.path, point.x, point.y)) {
        return true;
      }

      if (part.strokeWidth <= 0) {
        return false;
      }

      context.lineWidth = Math.max(part.strokeWidth, CANVAS_LAYER_CONFIG.minPickStrokeWidth);

      return context.isPointInStroke(part.path, point.x, point.y);
    });
  }

  private static probe(): CanvasRenderingContext2D | null
  {
    if (LayerContourHitTest.context === undefined) {
      LayerContourHitTest.context = typeof document === "undefined" || typeof Path2D === "undefined" ? null : document.createElement("canvas").getContext("2d");
    }

    return LayerContourHitTest.context;
  }
}
