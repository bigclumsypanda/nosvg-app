import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export class StrokeSimplifier
{
  static simplify(points: readonly Point[], tolerance: number): readonly Point[]
  {
    if (points.length <= 2 || tolerance <= 0) {
      return points;
    }

    const keep = new Array<boolean>(points.length).fill(false);
    keep[0] = true;
    keep[points.length - 1] = true;
    const pending: (readonly [number, number])[] = [[0, points.length - 1]];

    while (pending.length > 0) {
      const segment = pending.pop();

      if (segment === undefined) {
        break;
      }

      const split = StrokeSimplifier.farthest(points, segment[0], segment[1]);

      if (split === null || split.distance <= tolerance) {
        continue;
      }

      keep[split.index] = true;
      pending.push([segment[0], split.index], [split.index, segment[1]]);
    }

    return points.filter((_, index) => keep[index] === true);
  }

  static distanceToSegment(point: Point, start: Point, end: Point): number
  {
    const spanX = end.x - start.x;
    const spanY = end.y - start.y;
    const lengthSquared = spanX * spanX + spanY * spanY;

    if (lengthSquared === 0) {
      return Math.hypot(point.x - start.x, point.y - start.y);
    }

    const raw = ((point.x - start.x) * spanX + (point.y - start.y) * spanY) / lengthSquared;
    const clamped = Math.min(1, Math.max(0, raw));

    return Math.hypot(point.x - (start.x + clamped * spanX), point.y - (start.y + clamped * spanY));
  }

  private static farthest(points: readonly Point[], from: number, to: number): { readonly index: number; readonly distance: number } | null
  {
    const start = points[from];
    const end = points[to];

    if (start === undefined || end === undefined || to - from < 2) {
      return null;
    }

    let index = -1;
    let distance = -1;

    for (let cursor = from + 1; cursor < to; cursor += 1) {
      const point = points[cursor];

      if (point === undefined) {
        continue;
      }

      const candidate = StrokeSimplifier.distanceToSegment(point, start, end);

      if (candidate > distance) {
        distance = candidate;
        index = cursor;
      }
    }

    return index < 0 ? null : { index, distance };
  }
}
