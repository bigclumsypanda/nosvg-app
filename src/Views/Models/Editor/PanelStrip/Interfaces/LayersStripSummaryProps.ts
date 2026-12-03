import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

export interface LayersStripSummaryProps
{
  readonly frames: readonly Frame[];
  readonly activeFrameId: FrameId | null;
  readonly selectedCount: number;
  readonly onSelectFrame: (frameId: FrameId) => void;
}
