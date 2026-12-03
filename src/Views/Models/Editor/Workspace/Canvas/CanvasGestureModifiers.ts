import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import { CANVAS_LAYER_CONFIG } from "./Config/CanvasLayerConfig";
import type { CanvasPointerSample } from "./Interfaces/CanvasPointerSample";
import type { CanvasTravel } from "./Interfaces/CanvasTravel";

export class CanvasGestureModifiers
{
  static snappingSuspended(sample: CanvasPointerSample): boolean
  {
    return sample.ctrlKey || sample.metaKey;
  }

  static lockToDominantAxis(travel: CanvasTravel): CanvasTravel
  {
    if (Math.abs(travel.dx) >= Math.abs(travel.dy)) {
      return { dx: travel.dx, dy: 0 };
    }

    return { dx: 0, dy: travel.dy };
  }

  static roundTravel(travel: CanvasTravel): CanvasTravel
  {
    return { dx: Math.round(travel.dx), dy: Math.round(travel.dy) };
  }

  static withinDragThreshold(travelScreen: CanvasTravel): boolean
  {
    return Math.hypot(travelScreen.dx, travelScreen.dy) < CANVAS_LAYER_CONFIG.dragThresholdPx;
  }

  static sameRect(left: FrameRect, right: FrameRect): boolean
  {
    return left.x === right.x && left.y === right.y && left.width === right.width && left.height === right.height;
  }

  static ratio(next: number, start: number): number
  {
    return start > 0 ? next / start : 1;
  }
}
