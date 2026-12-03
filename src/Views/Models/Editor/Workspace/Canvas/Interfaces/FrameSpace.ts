import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

export interface FrameSpace
{
  readonly rect: FrameRect;
  readonly viewBox: ViewBox;
}
