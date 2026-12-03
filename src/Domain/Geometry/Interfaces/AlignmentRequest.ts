import type { AlignmentMode } from "../Types/AlignmentMode";
import type { DistributionAxis } from "../Types/DistributionAxis";
import type { Rect } from "./Rect";
import type { TransformSelectionTarget } from "./TransformSelectionTarget";

export interface AlignmentRequest
{
  readonly targets: readonly TransformSelectionTarget[];
  readonly reference: Rect;
  readonly align?: AlignmentMode;
  readonly distribute?: DistributionAxis;
}
