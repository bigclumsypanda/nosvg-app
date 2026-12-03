import type { FrameId } from "@/Domain/Project/Types/FrameId";

export interface FrameSvgImportOutcome
{
  readonly frameId: FrameId;
  readonly layerId: string;
  readonly warnings: readonly string[];
  readonly rasterOnly: boolean;
}
