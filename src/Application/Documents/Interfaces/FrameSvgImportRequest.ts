import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { FrameSvgImportSource } from "../Types/FrameSvgImportSource";

export interface FrameSvgImportRequest
{
  readonly frameId: FrameId;
  readonly source: FrameSvgImportSource;
  readonly anchor: Point | null;
  readonly bridgeCommit: boolean;
  readonly aboveLayerId?: string | null;
}
