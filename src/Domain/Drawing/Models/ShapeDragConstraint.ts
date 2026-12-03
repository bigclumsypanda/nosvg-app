import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { AngleSnap } from "@/Domain/Geometry/Models/AngleSnap";

import { DRAWING_GEOMETRY_CONFIG } from "../Config/DrawingGeometryConfig";
import type { DrawingStrokeShape } from "../Types/DrawingStrokeShape";

export class ShapeDragConstraint
{
  static corners(input: { readonly shape: DrawingStrokeShape; readonly origin: Point; readonly point: Point; readonly constrain: boolean; readonly fromCenter: boolean }): readonly [Point, Point]
  {
    const { origin } = input;
    const target = input.constrain ? ShapeDragConstraint.constrained(input.shape, origin, input.point) : input.point;

    if (!input.fromCenter) {
      return [origin, target];
    }

    return [{ x: 2 * origin.x - target.x, y: 2 * origin.y - target.y }, target];
  }

  private static constrained(shape: DrawingStrokeShape, origin: Point, point: Point): Point
  {
    if (shape === "line") {
      return AngleSnap.snap(origin, point, DRAWING_GEOMETRY_CONFIG.angleStepDegrees);
    }

    const dx = point.x - origin.x;
    const dy = point.y - origin.y;
    const side = Math.max(Math.abs(dx), Math.abs(dy));

    return { x: origin.x + Math.sign(dx || 1) * side, y: origin.y + Math.sign(dy || 1) * side };
  }
}
