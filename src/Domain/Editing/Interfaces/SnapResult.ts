import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import type { SnapGuide } from "./SnapGuide";

export interface SnapResult
{
  readonly delta: Point;
  readonly guides: readonly SnapGuide[];
}
