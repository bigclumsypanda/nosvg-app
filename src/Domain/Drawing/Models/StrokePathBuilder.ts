import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";

import { DRAWING_GEOMETRY_CONFIG } from "../Config/DrawingGeometryConfig";

export class StrokePathBuilder
{
  static toPathData(points: readonly Point[]): string
  {
    const first = points[0];

    if (first === undefined) {
      return "";
    }

    if (points.length === 1) {
      return `M${StrokePathBuilder.pair(first)}l${DRAWING_GEOMETRY_CONFIG.dotLength} 0`;
    }

    if (points.length === 2) {
      const second = points[1];

      return second === undefined ? "" : `M${StrokePathBuilder.pair(first)}L${StrokePathBuilder.pair(second)}`;
    }

    return `M${StrokePathBuilder.pair(first)}${StrokePathBuilder.curves(points)}`;
  }

  private static curves(points: readonly Point[]): string
  {
    let data = "";

    for (let index = 0; index + 1 < points.length; index += 1) {
      const previous = points[Math.max(0, index - 1)];
      const start = points[index];
      const end = points[index + 1];
      const next = points[Math.min(points.length - 1, index + 2)];

      if (previous === undefined || start === undefined || end === undefined || next === undefined) {
        continue;
      }

      const firstControl = { x: start.x + (end.x - previous.x) / 6, y: start.y + (end.y - previous.y) / 6 };
      const secondControl = { x: end.x - (next.x - start.x) / 6, y: end.y - (next.y - start.y) / 6 };
      data += `C${StrokePathBuilder.pair(firstControl)} ${StrokePathBuilder.pair(secondControl)} ${StrokePathBuilder.pair(end)}`;
    }

    return data;
  }

  private static pair(point: Point): string
  {
    const precision = DRAWING_GEOMETRY_CONFIG.coordinatePrecision;

    return `${GeometryNumber.format(point.x, precision)} ${GeometryNumber.format(point.y, precision)}`;
  }
}
