import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export interface SpiralShape
{
  readonly center: Point;
  readonly radius: number;
  readonly rotation: number;
  readonly turns: number;
}
