import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

export interface ArtworkRevealRequest
{
  readonly frameId: string;
  readonly toolCallId: string;
  readonly frameRect: FrameRect;
  readonly rects: readonly FrameRect[];
  readonly startAt: number;
}
