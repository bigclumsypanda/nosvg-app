import type { FrameResizeEdge } from "@/Application/Projects/ProjectFiles/Types/FrameResizeEdge";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

export interface FrameGestureState
{
  readonly frameId: FrameId;
  readonly pointerId: number;
  readonly entries: readonly { readonly id: FrameId; readonly rect: FrameRect }[];
  readonly frameOrder: readonly FrameId[];
  readonly startRect: FrameRect;
  readonly startClient: { readonly x: number; readonly y: number };
  readonly edge: FrameResizeEdge | null;
  lastProposed: FrameRect | null;
}
