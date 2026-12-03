import type { TransformDelta } from "@/Domain/Geometry/Interfaces/TransformDelta";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

export interface FrameLayerTransformCommand
{
  readonly frameId: FrameId;
  readonly layerIds: readonly string[];
  readonly delta: TransformDelta;
  readonly bridgeCommit: boolean;
}
