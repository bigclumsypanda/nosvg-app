import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export interface FrameSvgPlacementInput
{
  readonly source: ViewBox;
  readonly target: ViewBox;
  readonly anchor: Point | null;
}
