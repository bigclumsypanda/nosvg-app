import type { FrameSvgImportPlan } from "@/Application/Documents/Interfaces/FrameSvgImportPlan";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

export interface FrameSvgImportCommand
{
  readonly frameId: FrameId;
  readonly plan: FrameSvgImportPlan;
  readonly anchor: Point | null;
  readonly bridgeCommit: boolean;
  readonly aboveLayerId?: string | null;
}
