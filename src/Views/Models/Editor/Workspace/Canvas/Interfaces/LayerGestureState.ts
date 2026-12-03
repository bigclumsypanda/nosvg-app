import type { FrameResizeEdge } from "@/Application/Projects/ProjectFiles/Types/FrameResizeEdge";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { FrameSpace } from "./FrameSpace";
import type { LayerRotationState } from "./LayerRotationState";
import type { SnapTarget } from "./SnapTarget";

export interface LayerGestureState
{
  readonly frameId: string;
  readonly layerIds: readonly string[];
  readonly pointerId: number;
  readonly startClient: { readonly x: number; readonly y: number };
  readonly startBounds: FrameRect;
  readonly edge: FrameResizeEdge | null;
  readonly space: FrameSpace;
  readonly others: readonly SnapTarget[];
  readonly variants: { readonly without: string; readonly only: string };
  lastRect: FrameRect | null;
  readonly rotation: LayerRotationState | null;
}
