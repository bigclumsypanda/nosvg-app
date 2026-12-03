import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceImportPlan } from "../Interfaces/TraceImportPlan";
import type { TraceFrameMapping } from "./TraceFrameMapping";

export class TraceImportSummary
{
  static describe(input: {
    readonly plan: TraceImportPlan;
    readonly trace: VectorizeTrace;
    readonly mapping: TraceFrameMapping;
    readonly layerIds: ReadonlyMap<string, string>;
    readonly importLayerId: string;
  }): Record<string, unknown>
  {
    const { plan, trace, mapping } = input;
    const boxes = new Map(trace.regions.map((region) => [region.id, region.bbox]));
    let listed = 0;

    const layers = plan.layers.map((layer) => {
      const regions = layer.named.slice(0, Math.max(0, VECTORIZATION_LIMITS.importListing - listed));
      const details = layer.regions.length - layer.named.length;
      const refits = layer.regions.flatMap((id) => plan.simplified[id] ?? []);
      const nodes = refits.length === 0 ? null : [refits.reduce((sum, refit) => sum + refit.nodesBefore, 0), refits.reduce((sum, refit) => sum + refit.nodesAfter, 0)];

      const box = TraceImportSummary.union(layer.allRegions.flatMap((id) => {
        const bbox = boxes.get(id);

        return bbox === undefined ? [] : [mapping.box(bbox)];
      }));

      listed += regions.length;

      return {
        name: layer.name,
        layerId: input.layerIds.get(layer.elementId) ?? null,
        regions: regions.length === layer.named.length ? regions : [...regions, `… ${layer.named.length - regions.length} more`],
        ...(details === 0 ? {} : { details }),
        ...(nodes === null ? {} : { nodes: `${nodes[0]} → ${nodes[1]}` }),
        parameters: layer.parameters.length,
        ...(box === null ? {} : { box: TraceImportSummary.rounded([box.x, box.y, box.width, box.height]), center: TraceImportSummary.rounded([box.x + box.width / 2, box.y + box.height / 2]) }),
      };
    });

    const { a, b, c, d, e, f } = mapping.matrix;

    return {
      layerId: input.importLayerId,
      layers,
      sourceToFrame: [a, b, c, d, e, f].map((value) => Math.round(value * 10_000) / 10_000),
      ...(Object.keys(plan.fitted).length === 0 ? {} : { fitted: plan.fitted }),
      ...(plan.cuts.length === 0 ? {} : { cut: plan.cuts.map((cut) => ({ region: cut.region, by: cut.by, removed: cut.removed })) }),
      ...(plan.dropped.length === 0 ? {} : { dropped: plan.dropped.length }),
    };
  }

  private static union(boxes: readonly Rect[]): Rect | null
  {
    if (boxes.length === 0) {
      return null;
    }

    const left = Math.min(...boxes.map((box) => box.x));
    const top = Math.min(...boxes.map((box) => box.y));
    const right = Math.max(...boxes.map((box) => box.x + box.width));
    const bottom = Math.max(...boxes.map((box) => box.y + box.height));

    return { x: left, y: top, width: right - left, height: bottom - top };
  }

  private static rounded(values: readonly number[]): number[]
  {
    return values.map((value) => Math.round(value));
  }
}
