import type { Point } from "./Point";

export interface CameraState
{
  readonly zoom: number;
  readonly pan: Point;
}
