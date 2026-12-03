import type { SnapGuide } from "./SnapGuide";

export interface AxisSnap
{
  readonly delta: number;
  readonly guides: readonly SnapGuide[];
}
