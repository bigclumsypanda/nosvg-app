import type { FrameLayoutProposal } from "@/Domain/Project/Interfaces/FrameLayoutProposal";
import type { FrameLayoutEntry } from "@/Domain/Project/Interfaces/FrameLayoutRequest";
import type { FramePushVector } from "@/Domain/Project/Interfaces/FramePushVector";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import { FrameLayoutEngine } from "@/Domain/Project/Models/FrameLayoutEngine";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { FrameResizeEdge } from "../Types/FrameResizeEdge";
import { FrameResizePlanner } from "./FrameResizePlanner";

export class FrameGesturePreview
{
  static previewMove(snapshot: readonly FrameLayoutEntry[], frameOrder: readonly FrameId[], frameId: FrameId, proposedRect: FrameRect, dragDelta: FramePushVector): FrameLayoutProposal | null
  {
    const result = FrameLayoutEngine.resolve({
      entries: snapshot,
      frameOrder,
      initiatingId: frameId,
      proposedRect,
      push: dragDelta,
    });

    if (!result.ok) {
      return null;
    }

    return result.proposal;
  }

  static previewResize(
    snapshot: readonly FrameLayoutEntry[],
    frameOrder: readonly FrameId[],
    frameId: FrameId,
    before: FrameRect,
    after: FrameRect,
    edge: FrameResizeEdge,
  ): Readonly<Record<string, FrameRect>> | null
  {
    return FrameResizePlanner.plan(snapshot, frameOrder, frameId, before, after, edge);
  }
}
