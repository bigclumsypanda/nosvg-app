import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { ArtworkRevealDirection } from "../Types/ArtworkRevealDirection";

export interface ArtworkRevealTransition
{
  readonly id: number;
  readonly frameId: string;
  readonly from: string;
  readonly to: string;
  readonly region: FrameRect;
  readonly startAt: number;
  readonly direction: ArtworkRevealDirection;
}
