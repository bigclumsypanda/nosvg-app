import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { CANVAS_LAYER_CONFIG } from "./Config/CanvasLayerConfig";
import type { LayerDragOverlay } from "./Interfaces/LayerDragOverlay";

export class LayerRotationMath
{
  static bearing(pivot: Point, point: Point): number
  {
    return (Math.atan2(point.y - pivot.y, point.x - pivot.x) * 180) / Math.PI;
  }

  static turn(startBearing: number, bearing: number, snap: boolean): number
  {
    let degrees = bearing - startBearing;

    while (degrees > 180) {
      degrees -= 360;
    }

    while (degrees <= -180) {
      degrees += 360;
    }

    if (!snap) {
      return degrees;
    }

    const step = CANVAS_LAYER_CONFIG.rotationSnapDegrees;

    return Math.round(degrees / step) * step;
  }

  static matrixAround(pivot: Point, degrees: number): LayerDragOverlay["matrix"]
  {
    const radians = (degrees * Math.PI) / 180;
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);

    return {
      a: cosine,
      b: sine,
      c: -sine,
      d: cosine,
      e: pivot.x - cosine * pivot.x + sine * pivot.y,
      f: pivot.y - sine * pivot.x - cosine * pivot.y,
    };
  }
}
