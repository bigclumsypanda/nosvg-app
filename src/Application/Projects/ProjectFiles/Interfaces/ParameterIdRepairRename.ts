import type { FrameId } from "@/Domain/Project/Types/FrameId";

export type ParameterIdRepairRename = {
  readonly frameId: FrameId;
  readonly layerId: string;
  readonly index: number;
  readonly from: string;
  readonly to: string;
};
