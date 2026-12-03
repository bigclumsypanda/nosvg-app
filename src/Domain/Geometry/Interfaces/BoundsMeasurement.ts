import type { BoundsSemantics } from "./BoundsSemantics";
import type { Rect } from "./Rect";

export interface BoundsMeasurement
{
  readonly bounds: Rect | null;
  readonly semantics: BoundsSemantics;
}
