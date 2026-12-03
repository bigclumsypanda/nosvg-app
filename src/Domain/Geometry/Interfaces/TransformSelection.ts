import type { Point } from "./Point";
import type { Rect } from "./Rect";
import type { TransformSelectionTarget } from "./TransformSelectionTarget";

export interface TransformSelection
{
  readonly targets: readonly TransformSelectionTarget[];
  readonly bounds: Rect;
  readonly pivot: Point;
}
