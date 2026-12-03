import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";

import type { TraceImportLayerPlan } from "./TraceImportLayerPlan";
import type { TracePaperArea } from "./TracePaperArea";
import type { TraceRegionCut } from "./TraceRegionCut";
import type { TraceSimplifiedRegion } from "./TraceSimplifiedRegion";

export interface TraceImportPlan
{
  readonly svg: string;
  readonly layers: readonly TraceImportLayerPlan[];
  readonly regionLayers: Readonly<Record<string, string>>;
  readonly dropped: readonly VectorizeRegion[];
  readonly fitted: Readonly<Record<string, string>>;
  readonly cuts: readonly TraceRegionCut[];
  readonly simplified: Readonly<Record<string, TraceSimplifiedRegion>>;
  readonly paper: readonly TracePaperArea[];
}
