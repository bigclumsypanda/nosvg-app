import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { CanvasDropTarget } from "./CanvasDropTarget";

export interface PackCanvasHandle
{
  zoomIn(): void;
  zoomOut(): void;
  resetCamera(): void;
  fitPack(): void;
  focusFrame(frameId: FrameId): void;
  dropTargetAt(clientX: number, clientY: number): CanvasDropTarget | null;
}
