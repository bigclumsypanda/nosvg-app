import type { Point } from "../Interfaces/Point";

export class AngleSnap
{
  static snap(origin: Point, point: Point, stepDegrees: number): Point
  {
    const dx = point.x - origin.x;
    const dy = point.y - origin.y;
    const length = Math.hypot(dx, dy);

    if (length === 0 || stepDegrees <= 0) {
      return point;
    }

    const step = (stepDegrees * Math.PI) / 180;
    const angle = Math.round(Math.atan2(dy, dx) / step) * step;

    return { x: origin.x + Math.cos(angle) * length, y: origin.y + Math.sin(angle) * length };
  }

  static dominantAxis(delta: Point): Point
  {
    return Math.abs(delta.x) >= Math.abs(delta.y) ? { x: delta.x, y: 0 } : { x: 0, y: delta.y };
  }
}
