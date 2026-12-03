import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface LayerEditCommitRequest
{
  readonly frameId: FrameId;
  readonly layerId: string;
  readonly root: SvgElement;
  readonly layerName: string;
  readonly description: string;
  readonly bridgeCommit: boolean;
}
