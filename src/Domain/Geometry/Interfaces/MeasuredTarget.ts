import type { Rect } from "./Rect";
import type { TransformSelectionTarget } from "./TransformSelectionTarget";

export type MeasuredTarget = {
  readonly target: TransformSelectionTarget;
  readonly bounds: Rect;
};
