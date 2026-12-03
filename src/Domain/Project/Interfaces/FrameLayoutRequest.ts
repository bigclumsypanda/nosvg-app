import type { FrameId } from "../Types/FrameId";
import type { FramePushVector } from "./FramePushVector";
import type { FrameRect } from "./FrameRect";

export interface FrameLayoutEntry
{
  readonly id: FrameId;
  readonly rect: FrameRect;
}

export interface FrameLayoutRequest
{
  readonly entries: readonly FrameLayoutEntry[];
  readonly frameOrder: readonly FrameId[];
  readonly initiatingId: FrameId;
  readonly proposedRect: FrameRect;
  readonly push: FramePushVector;
}
