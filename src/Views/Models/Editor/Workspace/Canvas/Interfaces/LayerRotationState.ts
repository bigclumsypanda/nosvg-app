import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export interface LayerRotationState
{
  readonly pivot: Point;
  readonly startBearing: number;
  degrees: number | null;
}
