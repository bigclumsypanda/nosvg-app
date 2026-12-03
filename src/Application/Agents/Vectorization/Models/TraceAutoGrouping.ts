import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";

import type { ColorBucket } from "../Interfaces/ColorBucket";
import type { TraceImportGroup } from "../Interfaces/TraceImportGroup";
import type { TraceImportRequest } from "../Interfaces/TraceImportRequest";
import { TraceBackground } from "./TraceBackground";
import { TraceColorSpace } from "./TraceColorSpace";
import { TraceImportPlanner } from "./TraceImportPlanner";

export class TraceAutoGrouping
{
  static request(trace: VectorizeTrace, dropBackground: boolean): TraceImportRequest
  {
    const kept = dropBackground ? TraceBackground.strip(trace.regions) : trace.regions;
    const buckets = TraceAutoGrouping.buckets(trace, kept);
    const byColor: TraceImportRequest = { groups: TraceAutoGrouping.groups(buckets), rest: "drop" };

    if (TraceAutoGrouping.keepsOrder(trace, byColor)) {
      return byColor;
    }

    return { groups: [{ name: "Artwork", regions: kept.map((region) => region.id) }], rest: "drop" };
  }

  private static buckets(trace: VectorizeTrace, regions: readonly VectorizeRegion[]): ColorBucket[]
  {
    const buckets: ColorBucket[] = [];

    for (const region of regions) {
      const last = [...buckets].reverse().find((bucket) => bucket.color === region.color);

      if (last !== undefined) {
        last.members.push(region.id);

        if (TraceAutoGrouping.keepsOrder(trace, { groups: TraceAutoGrouping.groups(buckets), rest: "drop" })) {
          continue;
        }

        last.members.pop();
      }

      buckets.push({ color: region.color, members: [region.id] });
    }

    return buckets;
  }

  private static groups(buckets: readonly ColorBucket[]): TraceImportGroup[]
  {
    const names: string[] = [];
    const used = new Map<string, number>();

    for (const bucket of buckets) {
      const base = TraceColorSpace.swatch(bucket.color).name;
      const count = (used.get(base) ?? 0) + 1;

      used.set(base, count);
      names.push(count === 1 ? base : `${base} ${count}`);
    }

    return buckets.map((bucket, index) => ({ name: names[index] ?? bucket.color, regions: [...bucket.members] }));
  }

  private static keepsOrder(trace: VectorizeTrace, request: TraceImportRequest): boolean
  {
    return TraceImportPlanner.keepsOrder(trace, "auto", request);
  }
}
