import { StrokeSimplifier } from "@/Domain/Drawing/Models/StrokeSimplifier";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { ERASER_CONFIG } from "../Config/EditingConfig";

export class EraserOutline
{
  static pathData(trail: readonly Point[], radius: number): string
  {
    const points = StrokeSimplifier.simplify(trail, radius * ERASER_CONFIG.trailToleranceShare).slice(0, ERASER_CONFIG.maximumSegments + 1);
    const [only] = points;

    if (points.length === 1 && only !== undefined) {
      return EraserOutline.circle(only, radius);
    }

    const capsules: string[] = [];

    for (let index = 1; index < points.length; index += 1) {
      const from = points[index - 1];
      const to = points[index];

      if (from !== undefined && to !== undefined) {
        capsules.push(EraserOutline.capsule(from, to, radius));
      }
    }

    return capsules.join(" ");
  }

  static distance(point: Point, trail: readonly Point[]): number
  {
    let best = Number.POSITIVE_INFINITY;

    for (let index = 0; index < trail.length; index += 1) {
      const from = trail[index];
      const to = trail[index + 1] ?? from;

      if (from !== undefined && to !== undefined) {
        best = Math.min(best, EraserOutline.segmentDistance(point, from, to));
      }
    }

    return best;
  }

  private static capsule(from: Point, to: Point, radius: number): string
  {
    const length = Math.hypot(to.x - from.x, to.y - from.y);

    if (length < 1e-9) {
      return EraserOutline.circle(from, radius);
    }

    const nx = (-(to.y - from.y) / length) * radius;
    const ny = ((to.x - from.x) / length) * radius;

    return [
      `M${from.x + nx} ${from.y + ny}`,
      `L${to.x + nx} ${to.y + ny}`,
      `A${radius} ${radius} 0 0 1 ${to.x - nx} ${to.y - ny}`,
      `L${from.x - nx} ${from.y - ny}`,
      `A${radius} ${radius} 0 0 1 ${from.x + nx} ${from.y + ny}`,
      "Z",
    ].join(" ");
  }

  private static circle(center: Point, radius: number): string
  {
    return `M${center.x - radius} ${center.y} A${radius} ${radius} 0 1 1 ${center.x + radius} ${center.y} A${radius} ${radius} 0 1 1 ${center.x - radius} ${center.y} Z`;
  }

  private static segmentDistance(point: Point, from: Point, to: Point): number
  {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared));

    return Math.hypot(point.x - (from.x + t * dx), point.y - (from.y + t * dy));
  }
}
