import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import type { PathContour } from "../Interfaces/PathContour";
import { CubicBezier } from "./CubicBezier";

export class PathFlattener
{
  static flatten(contour: PathContour, curveSteps: number, maxStep = Number.POSITIVE_INFINITY): readonly Point[]
  {
    const { nodes } = contour;
    const first = nodes[0];

    if (first === undefined) {
      return [];
    }

    const points: Point[] = [first.point];
    const count = contour.closed ? nodes.length : nodes.length - 1;

    for (let index = 0; index < count; index += 1) {
      const from = nodes[index];
      const to = nodes[(index + 1) % nodes.length];

      if (from === undefined || to === undefined) {
        continue;
      }

      if (from.out === null && to.in === null) {
        points.push(...PathFlattener.line(from.point, to.point, maxStep));
        continue;
      }

      points.push(...CubicBezier.flatten(from.point, from.out ?? from.point, to.in ?? to.point, to.point, curveSteps).slice(1));
    }

    return points;
  }

  private static line(from: Point, to: Point, maxStep: number): readonly Point[]
  {
    const steps = Number.isFinite(maxStep) && maxStep > 0 ? Math.max(1, Math.ceil(CubicBezier.distance(from, to) / maxStep)) : 1;
    const points: Point[] = [];

    for (let step = 1; step <= steps; step += 1) {
      points.push(CubicBezier.lerp(from, to, step / steps));
    }

    return points;
  }
}
