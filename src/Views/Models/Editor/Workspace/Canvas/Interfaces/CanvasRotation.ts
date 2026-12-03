import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export interface CanvasRotation
{
  readonly pivot: Point;
  readonly degrees: number;
}
