import type { FrameBackground } from "@/Domain/Project/Interfaces/FrameBackground";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

export interface CanvasFrameView
{
  readonly id: string;
  readonly name: string;
  readonly rect: FrameRect;
  readonly background: FrameBackground;
  readonly artwork: string;
  readonly artworkReady?: boolean;
  readonly active: boolean;
  readonly opacity?: number;
}
