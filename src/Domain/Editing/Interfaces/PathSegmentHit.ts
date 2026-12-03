import type { PathSegmentRef } from "./PathSegmentRef";

export interface PathSegmentHit
{
  readonly segment: PathSegmentRef;
  readonly t: number;
  readonly distance: number;
}
