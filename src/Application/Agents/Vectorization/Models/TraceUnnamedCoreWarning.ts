import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";

import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceImportGroup } from "../Interfaces/TraceImportGroup";
import type { TraceRestMode } from "../Types/TraceRestMode";

export class TraceUnnamedCoreWarning
{
  static of(trace: VectorizeTrace, groups: readonly TraceImportGroup[], rest: TraceRestMode): { readonly code: string; readonly message: string }[]
  {
    if (rest === "keep") {
      return [];
    }

    const named = new Set(groups.flatMap((group) => group.regions));
    const counts = new Map<string, number>();

    for (const region of trace.regions) {
      const home = region.small ? region.parent : undefined;

      if (home !== undefined && !named.has(region.id) && !named.has(home)) {
        counts.set(home, (counts.get(home) ?? 0) + 1);
      }
    }

    const byId = new Map(trace.regions.map((region) => [region.id, region]));
    const where = rest === "drop" ? "out of the import" : "into the 'Other' layer";

    return [...counts.entries()]
      .filter(([id, count]) => count >= VECTORIZATION_LIMITS.unnamedCoreDetails && byId.get(id)?.background !== true)
      .map(([id, count]) => ({ code: "unnamed-region-details", message: `${id} is in no group, so its ${count} small regions went ${where} with it; name ${id} in a group to keep them` }));
  }
}
