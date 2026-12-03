import type { CanvasPointerSample } from "./CanvasPointerSample";
import type { CanvasTravel } from "./CanvasTravel";
import type { SnapTarget } from "./SnapTarget";

export interface GestureStep
{
  readonly travel: CanvasTravel;
  readonly others: readonly SnapTarget[];
  readonly sample: CanvasPointerSample;
  readonly zoom: number;
}
