import type { Point } from "./Point";

export interface TransformDelta
{
  readonly translation?: Point;
  readonly scale?: Point;
  readonly rotation?: number;
  readonly preserveAspectRatio?: boolean;
  readonly pivot?: Point;
}
