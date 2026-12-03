import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";

import type { TracePlannedLayer } from "../Interfaces/TracePlannedLayer";

export class TraceDetailInheritance
{
  static apply(trace: VectorizeTrace, layers: readonly TracePlannedLayer[]): void
  {
    const named = new Set(layers.flatMap((layer) => layer.regions.map((region) => region.id)));
    const owner = new Map(layers.flatMap((layer) => layer.regions.map((region) => [region.id, layer] as const)));

    const byId = new Map(trace.regions.map((region) => [region.id, region] as const));

    for (const region of trace.regions) {
      const parent = region.parent !== undefined && owner.has(region.parent) ? region.parent : undefined;
      const home = region.small ? (parent ?? TraceDetailInheritance.areaNextTo(region, byId, owner) ?? region.parent) : undefined;
      const layer = home === undefined || named.has(region.id) ? undefined : owner.get(home);

      if (layer !== undefined) {
        layer.regions.push(region);
        owner.set(region.id, layer);
      }
    }
  }

  private static areaNextTo(region: VectorizeRegion, byId: ReadonlyMap<string, VectorizeRegion>, owner: ReadonlyMap<string, TracePlannedLayer>): string | undefined
  {
    if (region.area !== true) {
      return undefined;
    }

    return region.neighbors
      .map((id) => byId.get(id))
      .filter((neighbor): neighbor is VectorizeRegion => neighbor?.area === true && owner.has(neighbor.id))
      .sort((left, right) => right.areaPct - left.areaPct)[0]?.id;
  }
}
