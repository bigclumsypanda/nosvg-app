import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";

import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";

export class TraceImportDropWarning
{
  static of(dropped: readonly VectorizeRegion[]): { readonly code: string; readonly message: string }[]
  {
    const kept = dropped.filter((region) => region.background !== true);
    const area = kept.reduce((sum, region) => sum + region.areaPct, 0);
    const warnings: { readonly code: string; readonly message: string }[] = [];

    if (area >= VECTORIZATION_LIMITS.droppedAreaWarning) {
      warnings.push({ code: "dropped-area", message: `dropped regions cover ${Math.round(area)}% of the picture; name them in groups unless leaving them out was meant` });
    }

    return warnings;
  }
}
