import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export interface StarShape
{
  readonly center: Point;
  readonly radius: number;
  readonly rotation: number;
  readonly corners: number;
  readonly innerRatio: number;
}
