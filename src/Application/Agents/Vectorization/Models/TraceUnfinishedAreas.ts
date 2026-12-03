import type { VectorizeComparison } from "@/Application/Ports/Interfaces/VectorizeComparison";
import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { VECTORIZATION_LIMITS, VECTORIZATION_TOOL_CONFIG } from "../Config/VectorizationToolConfig";
import type { TraceFrameMapping } from "./TraceFrameMapping";

export class TraceUnfinishedAreas
{
  static of(comparison: VectorizeComparison, input: {
    readonly regions: ReadonlyMap<string, VectorizeRegion>;
    readonly isScored: (id: string) => boolean;
    readonly regionLayers: Readonly<Record<string, string>>;
    readonly artwork: SvgTree;
    readonly mapping: TraceFrameMapping;
    readonly names: (layerId: string) => string;
  }): { readonly count: number; readonly listed: readonly Record<string, unknown>[] }
  {
    const fillOf = (id: string): string | undefined => {
      const layer = input.regionLayers[id];

      return layer === undefined ? undefined : TraceUnfinishedAreas.currentFill(input.artwork, layer, id);
    };

    const off = comparison.regions
      .filter((score) => input.isScored(score.id) && input.regions.get(score.id)?.area === true)
      .filter((score) => score.deltaE >= VECTORIZATION_LIMITS.fillSameDeltaE && fillOf(score.id)?.toLowerCase() === VECTORIZATION_TOOL_CONFIG.paperColor)
      .sort((left, right) => right.deltaE - left.deltaE);

    const listed = off.slice(0, VECTORIZATION_LIMITS.unfinishedListed).map((score) => {
      const region = input.regions.get(score.id);
      const box = region === undefined ? null : input.mapping.box(region.bbox);
      const layer = input.regionLayers[score.id];
      const current = fillOf(score.id);

      return {
        id: score.id,
        ...(layer === undefined ? {} : { layer: input.names(layer) }),
        ...(region?.shows === undefined ? {} : { shows: region.shows }),
        ...(current === undefined ? {} : { current }),
        ...(box === null ? {} : { box: [box.x, box.y, box.width, box.height].map((value) => Math.round(value)) }),
      };
    });

    return { count: off.length, listed };
  }

  static note(count: number, listed: number): string
  {
    if (count === 0) {
      return "; nothing unfinished";
    }

    const shown = listed < count ? `, the first ${listed} listed` : "";

    return `; to finish: ${count} holes — areas still white paper where the picture shows a color${shown} (unfinished: region, layer, the color it shows, its box in the frame) — `
      + "color each yourself (a fill, or set_layer_parameter), or draw inside the part's layer what the trace did not separate, following the traced form; "
      + "a hole must never be handed over";
  }

  private static currentFill(artwork: SvgTree, layerId: string, regionId: string): string | undefined
  {
    const layer = SvgNavigation.resolveTarget(artwork, layerId)?.node;
    const pattern = new RegExp(`^t\\d+-${regionId}$`, "u");

    const find = (element: SvgElement): SvgElement | undefined => {
      if (pattern.test(SvgNavigation.getAttribute(element, "id") ?? "")) {
        return element;
      }

      for (const child of element.children) {
        const found = child.kind === "element" ? find(child) : undefined;

        if (found !== undefined) {
          return found;
        }
      }

      return undefined;
    };

    const element = layer === undefined ? undefined : find(layer);

    return element === undefined ? undefined : SvgNavigation.getAttribute(element, "fill");
  }
}
