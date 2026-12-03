import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { LayerRotationState } from "./Interfaces/LayerRotationState";
import { LayerRotationMath } from "./LayerRotationMath";

export class LayerGestureRotation
{
  static start(bounds: FrameRect, pointer: Point, ownCenter: Point | null = null): LayerRotationState
  {
    const pivot = ownCenter ?? { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };

    return { pivot, startBearing: LayerRotationMath.bearing(pivot, pointer), degrees: null };
  }

  static turnTo(state: LayerRotationState, pointer: Point, snap: boolean): void
  {
    state.degrees = LayerRotationMath.turn(state.startBearing, LayerRotationMath.bearing(state.pivot, pointer), snap);
  }
}
