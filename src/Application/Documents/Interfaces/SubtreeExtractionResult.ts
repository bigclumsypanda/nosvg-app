import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { BoundsSemantics } from "@/Domain/Geometry/Interfaces/BoundsSemantics";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import type { SubtreeExtractionPolicy } from "../Types/SubtreeExtractionPolicy";
import type { ExtractedLayerInfo } from "./ExtractedLayerInfo";
import type { SubtreeExtractionWarning } from "./SubtreeExtractionWarning";

export interface SubtreeExtractionResult
{
  readonly svg: string;
  readonly policy: SubtreeExtractionPolicy;
  readonly revision: number;
  readonly layerIds: readonly string[];
  readonly layers: readonly ExtractedLayerInfo[];
  readonly bounds: Rect | null;
  readonly boundsSemantics: BoundsSemantics;
  readonly viewBox: ViewBox;
  readonly padding: number;
  readonly estimatedBytes: number;
  readonly maxBytes: number | null;
  readonly sizeExceeded: boolean;
  readonly warnings: readonly SubtreeExtractionWarning[];
}
