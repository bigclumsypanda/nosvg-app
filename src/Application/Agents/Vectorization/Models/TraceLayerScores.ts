import type { VectorizeComparison } from "@/Application/Ports/Interfaces/VectorizeComparison";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";

import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceLayerScore } from "../Interfaces/TraceLayerScore";

export class TraceLayerScores
{
  static of(
    comparison: VectorizeComparison,
    input: { readonly trace: VectorizeTrace; readonly regionLayers: Readonly<Record<string, string>>; readonly names: (layerId: string) => string },
  ): TraceLayerScore[]
  {
    const area = new Map(input.trace.regions.map((region) => [region.id, Math.max(region.areaPct, 0.001)]));
    const totals = new Map<string, { weight: number; iou: number; deltaE: number }>();

    for (const score of comparison.regions) {
      const layer = input.regionLayers[score.id];

      if (layer === undefined) {
        continue;
      }

      const weight = area.get(score.id) ?? 0.001;
      const total = totals.get(layer) ?? { weight: 0, iou: 0, deltaE: 0 };

      totals.set(layer, { weight: total.weight + weight, iou: total.iou + score.iou * weight, deltaE: total.deltaE + score.deltaE * weight });
    }

    return [...totals.entries()]
      .map(([layer, total]) => ({ layer, name: input.names(layer), iou: TraceLayerScores.round(total.iou / total.weight), deltaE: TraceLayerScores.round(total.deltaE / total.weight) }))
      .sort((left, right) => left.iou - right.iou || right.deltaE - left.deltaE)
      .slice(0, VECTORIZATION_LIMITS.layerScores);
  }

  private static round(value: number): number
  {
    return Math.round(value * 100) / 100;
  }
}
