import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { ArtworkRevealDirection } from "../Types/ArtworkRevealDirection";

export interface ArtworkRevealPaint
{
  readonly from: HTMLImageElement;
  readonly to: HTMLImageElement;
  readonly region: FrameRect;
  readonly progress: number;
  readonly direction: ArtworkRevealDirection;
}
