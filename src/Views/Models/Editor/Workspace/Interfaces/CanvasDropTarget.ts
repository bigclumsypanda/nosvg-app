import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

export interface CanvasDropTarget
{
  readonly frameId: FrameId;
  readonly anchor: Point;
}
