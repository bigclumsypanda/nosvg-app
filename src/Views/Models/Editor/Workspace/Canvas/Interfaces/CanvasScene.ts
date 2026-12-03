import type { CameraState } from "@/Domain/Geometry/Interfaces/CameraState";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { DrawingOverlay } from "../../../Drawing/Interfaces/DrawingOverlay";
import type { ArtworkRevealPaint } from "./ArtworkRevealPaint";
import type { CanvasFrameView } from "./CanvasFrameView";
import type { CanvasMeasure } from "./CanvasMeasure";
import type { CanvasOutlines } from "./CanvasOutlines";
import type { CanvasRotation } from "./CanvasRotation";
import type { LayerDragOverlay } from "./LayerDragOverlay";
import type { SnapGuide } from "./SnapGuide";

export interface CanvasScene
{
  readonly frames: readonly CanvasFrameView[];
  readonly camera: CameraState;
  readonly guides: readonly SnapGuide[];
  readonly selection: { readonly rect: FrameRect; readonly handles: boolean; readonly kind: "frame" | "layers"; readonly outlined?: boolean } | null;
  readonly hover: FrameRect | null;
  readonly outlines: CanvasOutlines;
  readonly measure: CanvasMeasure | null;
  readonly layerDrag: LayerDragOverlay | null;
  readonly rotation: CanvasRotation | null;
  readonly reveals: ReadonlyMap<string, readonly ArtworkRevealPaint[]>;
  readonly drawing: DrawingOverlay | null;
  readonly width: number;
  readonly height: number;
}
