import type { LayerBinding } from "@/Domain/Document/Interfaces/LayerBinding";

import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceColorParameter } from "../Interfaces/TraceColorParameter";
import type { TraceColorTarget } from "../Interfaces/TraceColorTarget";
import type { TraceImportLayerPlan } from "../Interfaces/TraceImportLayerPlan";
import type { TracePlannedLayer } from "../Interfaces/TracePlannedLayer";
import { TraceColorNamer } from "./TraceColorNamer";
import type { TraceLayerPalette } from "./TraceLayerPalette";
import type { TraceRegionMarkup } from "./TraceRegionMarkup";

export class TraceLayerPlanBuilder
{
  static build(layer: TracePlannedLayer, palette: TraceLayerPalette, regions: Pick<TraceRegionMarkup, "omitted" | "fitted" | "edged">): TraceImportLayerPlan
  {
    const painted = palette.colors
      .map((entry) => ({ ...entry, targets: entry.targets.filter((target) => !regions.omitted.has(target.region)) }))
      .filter((entry) => entry.targets.length > 0);

    const total = painted.reduce((sum, entry) => sum + entry.area, 0);

    const colors = painted
      .filter((entry, index) => index === 0 || entry.area >= total * VECTORIZATION_LIMITS.colorParameterMinShare)
      .slice(0, VECTORIZATION_LIMITS.colorParametersPerLayer);

    const parameters = TraceColorNamer.name(layer.group.name, colors).map(({ id, name, color }): TraceColorParameter => ({
      id,
      name,
      kind: "color",
      bindings: color.targets.flatMap((target) => TraceLayerPlanBuilder.bindings(target, regions)),
    }));

    const all = (planned: TracePlannedLayer): string[] => [...planned.regions.map((region) => region.id), ...planned.children.flatMap((child) => all(child))];

    return { elementId: layer.elementId, name: layer.group.name, regions: layer.regions.map((region) => region.id), named: layer.group.regions, allRegions: all(layer), parameters };
  }

  private static bindings(target: TraceColorTarget, regions: Pick<TraceRegionMarkup, "fitted" | "edged">): LayerBinding[]
  {
    if (regions.fitted[target.region] === "ring") {
      return [{ kind: "attribute", element: target.element, attribute: "stroke" }];
    }

    const fill: LayerBinding = { kind: "attribute", element: target.element, attribute: "fill" };

    return regions.edged.has(target.region) ? [fill, { kind: "attribute", element: target.element, attribute: "stroke" }] : [fill];
  }
}
