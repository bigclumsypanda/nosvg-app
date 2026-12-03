import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { SnapGuide } from "./SnapGuide";

export interface SnapResult
{
  readonly rect: FrameRect;
  readonly dx: number;
  readonly dy: number;
  readonly guides: readonly SnapGuide[];
}
