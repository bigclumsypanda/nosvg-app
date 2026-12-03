import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { FrameSpace } from "./FrameSpace";

export interface CanvasMeasure
{
  readonly space: FrameSpace;
  readonly target: FrameRect | null;
}
