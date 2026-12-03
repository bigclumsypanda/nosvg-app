import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

export interface SnapMatch
{
  readonly offset: number;
  readonly line: number;
  readonly target: Rect;
}
