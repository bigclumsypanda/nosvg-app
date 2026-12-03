import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import { IDENTITY_MATRIX } from "@/Domain/Geometry/Config/MatrixDefaults";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import { MutationIdSlug } from "../../Models/MutationIdSlug";
import { VECTORIZATION_TOOL_CONFIG } from "../Config/VectorizationToolConfig";
import type { TraceArrangement } from "../Interfaces/TraceArrangement";
import type { TraceImportPlan } from "../Interfaces/TraceImportPlan";
import type { TraceImportRequest } from "../Interfaces/TraceImportRequest";
import type { TracePlannedLayer } from "../Interfaces/TracePlannedLayer";
import type { TraceArrangedItem } from "../Types/TraceArrangedItem";
import type { TraceOrderItem } from "../Types/TraceOrderItem";
import { TraceCutLedger } from "./TraceCutLedger";
import { TraceDetailInheritance } from "./TraceDetailInheritance";
import { TraceFrameMapping } from "./TraceFrameMapping";
import { TraceImportPaintOrder } from "./TraceImportPaintOrder";
import { TraceImportPlanError } from "./TraceImportPlanError";
import { TraceLayerPalette } from "./TraceLayerPalette";
import { TraceLayerPlanBuilder } from "./TraceLayerPlanBuilder";
import { TraceOrderSuggestion } from "./TraceOrderSuggestion";
import { TraceRegionMarkup } from "./TraceRegionMarkup";

export class TraceImportPlanner
{
  static plan(trace: VectorizeTrace, handle: string, request: TraceImportRequest, placement?: { readonly toFrame: Matrix2D; readonly frame: Rect }): TraceImportPlan
  {
    let arranged: TraceArrangement;

    try {
      arranged = TraceImportPlanner.arrange(trace, handle, request);
    } catch (error) {
      throw TraceOrderSuggestion.explain(error, request, {
        works: (candidate) => TraceImportPlanner.keepsOrder(trace, handle, candidate),
        cuts: (candidate) => TraceImportPlanner.cutCount(trace, handle, candidate),
      });
    }

    const mapping = new TraceFrameMapping(placement?.toFrame ?? IDENTITY_MATRIX);
    const palettes = arranged.layers.map((layer) => ({ layer, palette: TraceLayerPalette.of(handle, layer) }));
    const regions = new TraceRegionMarkup(trace, handle, { mapping, ledger: arranged.ledger, snaps: new Map(palettes.flatMap(({ palette }) => [...palette.snaps])) });
    const body = arranged.items.map((item) => TraceImportPlanner.itemMarkup(item, regions)).join("");
    const box = placement?.frame ?? { x: 0, y: 0, width: trace.width, height: trace.height };
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" width="${box.width}" height="${box.height}">${body}</svg>`;
    const regionLayers: Record<string, string> = {};

    for (const layer of arranged.layers) {
      for (const region of layer.regions) {
        regionLayers[region.id] = layer.elementId;
      }
    }

    return {
      svg,
      layers: palettes.map(({ layer, palette }) => TraceLayerPlanBuilder.build(layer, palette, regions)),
      regionLayers,
      dropped: request.rest === "drop" ? arranged.rest : [],
      fitted: regions.fitted,
      cuts: regions.cuts,
      simplified: regions.simplified,
      paper: regions.paper,
    };
  }

  static arrange(trace: VectorizeTrace, handle: string, request: TraceImportRequest): TraceArrangement
  {
    const byId = new Map(trace.regions.map((region) => [region.id, region]));
    const layers = TraceImportPlanner.layers(request, byId, handle);

    TraceDetailInheritance.apply(trace, layers);

    const assigned = new Set(layers.flatMap((layer) => layer.regions.map((region) => region.id)));
    const rest = trace.regions.filter((region) => !assigned.has(region.id));
    const roots = TraceImportPlanner.nest(layers, request);

    if (request.rest === "group" && rest.length > 0) {
      roots.push({ group: { name: VECTORIZATION_TOOL_CONFIG.restLayerName, regions: [] }, elementId: `${handle}-layer-rest`, regions: rest, children: [] });
    }

    const loose = request.rest === "keep" ? rest : [];
    const overlaps = new Map(trace.regions.map((region) => [region.id, region.over ?? []]));
    const ledger = new TraceCutLedger();
    const cutting = request.overlaps === "cut" ? ledger : undefined;
    const rootItems: TraceOrderItem[] = [...roots.map((layer) => ({ kind: "layer" as const, layer })), ...loose.map((region) => ({ kind: "region" as const, region }))];

    const arrangeItem = (item: TraceOrderItem, group: TracePlannedLayer | null): TraceArrangedItem => {
      if (item.kind === "region") {
        return { kind: "region", region: item.region, group };
      }

      const { layer } = item;
      const parts: TraceOrderItem[] = [...layer.regions.map((region) => ({ kind: "region" as const, region })), ...layer.children.map((child) => ({ kind: "layer" as const, layer: child }))];

      return { kind: "layer", layer, parts: TraceImportPaintOrder.order(parts, overlaps, cutting).map((part) => arrangeItem(part, layer)) };
    };

    const items = TraceImportPaintOrder.order(rootItems, overlaps, cutting).map((item) => arrangeItem(item, null));

    return { items, layers: TraceImportPlanner.flatten(roots), rest, ledger };
  }

  static keepsOrder(trace: VectorizeTrace, handle: string, request: TraceImportRequest): boolean
  {
    try {
      TraceImportPlanner.arrange(trace, handle, request);

      return true;
    } catch (error) {
      if (!(error instanceof TraceImportPlanError)) {
        throw error;
      }

      return false;
    }
  }

  private static cutCount(trace: VectorizeTrace, handle: string, request: TraceImportRequest): number | null
  {
    try {
      return TraceImportPlanner.arrange(trace, handle, { ...request, overlaps: "cut" }).ledger.size;
    } catch (error) {
      if (!(error instanceof TraceImportPlanError)) {
        throw error;
      }

      return null;
    }
  }

  private static layers(request: TraceImportRequest, byId: ReadonlyMap<string, VectorizeRegion>, handle: string): TracePlannedLayer[]
  {
    const seen = new Map<string, string>();
    const names = new Set<string>();

    return request.groups.map((group, index) => {
      if (names.has(group.name)) {
        throw new TraceImportPlanError(`two groups are named '${group.name}'; give each group its own name`);
      }

      names.add(group.name);

      const unknown = group.regions.filter((id) => !byId.has(id));

      if (unknown.length > 0) {
        throw new TraceImportPlanError(`group '${group.name}' names regions the trace does not have: ${unknown.slice(0, 10).join(", ")}`);
      }

      const regions = group.regions.map((id) => {
        const owner = seen.get(id);

        if (owner !== undefined) {
          throw new TraceImportPlanError(`region ${id} is in both '${owner}' and '${group.name}'; put it in one group`);
        }

        seen.set(id, group.name);

        return byId.get(id)!;
      });

      return { group, elementId: `${handle}-layer-${index + 1}-${MutationIdSlug.slug(group.name)}`, regions, children: [] };
    });
  }

  private static nest(layers: TracePlannedLayer[], request: TraceImportRequest): TracePlannedLayer[]
  {
    const byName = new Map(layers.map((layer) => [layer.group.name, layer]));
    const roots: TracePlannedLayer[] = [];

    for (const layer of layers) {
      const parentName = layer.group.parent;

      if (parentName === undefined) {
        roots.push(layer);
        continue;
      }

      const parent = byName.get(parentName);

      if (parent === undefined) {
        throw new TraceImportPlanError(`group '${layer.group.name}' nests in '${parentName}', which is not one of the groups`);
      }

      if (TraceImportPlanner.isAncestor(layer.group.name, parentName, request)) {
        throw new TraceImportPlanError(`groups '${layer.group.name}' and '${parentName}' nest in each other`);
      }

      parent.children.push(layer);
    }

    return roots;
  }

  private static isAncestor(name: string, of: string, request: TraceImportRequest): boolean
  {
    const parents = new Map(request.groups.map((group) => [group.name, group.parent]));
    let current: string | undefined = of;

    for (let steps = 0; current !== undefined && steps <= request.groups.length; steps += 1) {
      if (current === name) {
        return true;
      }

      current = parents.get(current);
    }

    return current !== undefined;
  }

  private static flatten(layers: readonly TracePlannedLayer[]): TracePlannedLayer[]
  {
    return layers.flatMap((layer) => [layer, ...TraceImportPlanner.flatten(layer.children)]);
  }

  private static itemMarkup(item: TraceArrangedItem, regions: TraceRegionMarkup): string
  {
    if (item.kind === "region") {
      return regions.markup(item.region, item.group?.group ?? null);
    }

    const parts = item.parts.map((part) => TraceImportPlanner.itemMarkup(part, regions)).join("");

    return `<g id="${item.layer.elementId}"><title>${TraceImportPlanner.escape(item.layer.group.name)}</title>${parts}</g>`;
  }

  private static escape(text: string): string
  {
    return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  }
}
