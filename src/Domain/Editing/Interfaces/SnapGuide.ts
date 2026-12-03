import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export interface SnapGuide
{
  readonly from: Point;
  readonly to: Point;
}
