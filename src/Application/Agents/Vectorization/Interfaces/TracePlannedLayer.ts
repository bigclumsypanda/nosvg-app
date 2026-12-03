import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";

import type { TraceImportGroup } from "./TraceImportGroup";

export interface TracePlannedLayer
{
  readonly group: TraceImportGroup;
  readonly elementId: string;
  readonly regions: VectorizeRegion[];
  readonly children: TracePlannedLayer[];
}
