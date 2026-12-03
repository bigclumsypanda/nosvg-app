import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export interface CanvasTouchStep
{
  readonly pan: Point;
  readonly zoom: number;
  readonly anchor: Point;
}
