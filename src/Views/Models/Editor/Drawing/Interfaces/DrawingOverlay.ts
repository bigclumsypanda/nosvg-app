import type { PathNodeRef } from "@/Domain/Editing/Interfaces/PathNodeRef";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { FrameSpace } from "../../Workspace/Canvas/Interfaces/FrameSpace";
import type { DrawingGesturePaint } from "./DrawingGesturePaint";
import type { DrawingNodeTarget } from "./DrawingNodeTarget";

export interface DrawingOverlay
{
  readonly frameId: string;
  readonly rect: FrameRect;
  readonly space: FrameSpace;
  readonly layerMarkup: string | null;
  readonly split: { readonly still: string; readonly moving: string } | null;
  readonly gesture: DrawingGesturePaint;
  readonly selection: { readonly bounds: Rect; readonly handles: boolean } | null;
  readonly nodes: { readonly target: DrawingNodeTarget; readonly selected: readonly PathNodeRef[] } | null;
  readonly cursor: { readonly center: Point; readonly radius: number; readonly erasing: boolean } | null;
}
