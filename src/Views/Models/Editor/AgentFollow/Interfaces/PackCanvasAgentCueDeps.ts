import type { RefObject } from "react";

import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { ArtworkRevealTimeline } from "../../Workspace/Canvas/ArtworkRevealTimeline";
import type { FrameLayerBox } from "../../Workspace/Canvas/Interfaces/FrameLayerBox";
import type { AgentCanvasCueBus } from "../Models/AgentCanvasCueBus";

export interface PackCanvasAgentCueDeps
{
  readonly cues: AgentCanvasCueBus | null;
  readonly orderedFrames: readonly Frame[];
  readonly camera: {
    readonly follow: (rects: readonly FrameRect[], durationMs: number) => number;
    readonly userMovedAt: RefObject<number>;
  };
  readonly measureLayers: (frameId: string) => readonly FrameLayerBox[];
  readonly reveals: ArtworkRevealTimeline;
  readonly isCameraHeld: () => boolean;
  readonly requestRender: () => void;
}
