import type { CameraState } from "@/Domain/Geometry/Interfaces/CameraState";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { DrawingOverlay } from "../../../Drawing/Interfaces/DrawingOverlay";
import type { CanvasTool } from "../../Interfaces/CanvasTool";
import type { ArtworkRevealPaint } from "./ArtworkRevealPaint";
import type { CanvasFrameView } from "./CanvasFrameView";
import type { CanvasMeasure } from "./CanvasMeasure";
import type { CanvasOutlines } from "./CanvasOutlines";
import type { CanvasRotation } from "./CanvasRotation";
import type { LayerDragOverlay } from "./LayerDragOverlay";
import type { SnapGuide } from "./SnapGuide";

export interface CanvasSceneInput
{
  readonly frameViews: readonly CanvasFrameView[];
  readonly size: { readonly width: number; readonly height: number };
  readonly tool: CanvasTool;
  readonly camera: CameraState;
  readonly previewedRect: (frameId: string, committed: FrameRect) => FrameRect;
  readonly guides: readonly SnapGuide[];
  readonly layerSelection: FrameRect | null;
  readonly layerSelectionMovable: boolean;
  readonly hover: FrameRect | null;
  readonly outlines?: CanvasOutlines;
  readonly layerDrag: LayerDragOverlay | null;
  readonly reveals?: ReadonlyMap<string, readonly ArtworkRevealPaint[]>;
  readonly drawing?: DrawingOverlay | null;
  readonly measure?: CanvasMeasure | null;
  readonly rotation?: CanvasRotation | null;
}
