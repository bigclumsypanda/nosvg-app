import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export class CubicBezier
{
  static pointAt(p0: Point, c1: Point, c2: Point, p3: Point, t: number): Point
  {
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;

    return { x: a * p0.x + b * c1.x + c * c2.x + d * p3.x, y: a * p0.y + b * c1.y + c * c2.y + d * p3.y };
  }

  static split(p0: Point, c1: Point, c2: Point, p3: Point, t: number): { readonly left: readonly [Point, Point]; readonly point: Point; readonly right: readonly [Point, Point] }
  {
    const ab = CubicBezier.lerp(p0, c1, t);
    const bc = CubicBezier.lerp(c1, c2, t);
    const cd = CubicBezier.lerp(c2, p3, t);
    const abc = CubicBezier.lerp(ab, bc, t);
    const bcd = CubicBezier.lerp(bc, cd, t);
    const point = CubicBezier.lerp(abc, bcd, t);

    return { left: [ab, abc], point, right: [bcd, cd] };
  }

  static flatten(p0: Point, c1: Point, c2: Point, p3: Point, steps: number): readonly Point[]
  {
    const points: Point[] = [];

    for (let step = 0; step <= steps; step += 1) {
      points.push(CubicBezier.pointAt(p0, c1, c2, p3, step / steps));
    }

    return points;
  }

  static lerp(from: Point, to: Point, t: number): Point
  {
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  }

  static distance(from: Point, to: Point): number
  {
    return Math.hypot(to.x - from.x, to.y - from.y);
  }
}
