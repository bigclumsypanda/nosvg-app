import type { FrameId } from "../Types/FrameId";
import type { FrameRect } from "./FrameRect";

export interface FrameLayoutProposal
{
  readonly rects: Readonly<Record<string, FrameRect>>;
  readonly movedIds: readonly FrameId[];
}
