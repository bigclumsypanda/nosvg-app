import type { BaseLayerState } from "@/Domain/Layers/Interfaces/BaseLayerState";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import { DEFAULT_SORTING_LAYER_ID, DEFAULT_SORTING_ORDER } from "@/Domain/Sorting/Config/SortingLayerDefaults";
import type { LayerSorting } from "@/Domain/Sorting/Interfaces/LayerSorting";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { LayerSortingResolver } from "@/Domain/Sorting/Models/LayerSortingResolver";
import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";

import { MIXED_VALUE } from "../Config/MixedValue";
import type { LayerSortingModel } from "../Interfaces/LayerSortingModel";
import type { MixedValue } from "../Types/MixedValue";

export class LayerSortingModelFactory
{
  static create(state: BaseLayerState, roots: readonly SemanticNode[], sortingLayers: readonly SortingLayer[]): LayerSortingModel
  {
    const catalog = SortingLayerCatalog.normalize(sortingLayers);
    const resolved = new LayerSortingResolver(state.manifest, catalog).resolveAll(state.artwork);
    const sortings = roots.map((root) => resolved.get(root.id)).filter((sorting): sorting is LayerSorting => sorting !== undefined);
    const single = roots.length === 1 ? roots[0] : undefined;

    return {
      options: [...catalog].reverse(),
      ownLayer: LayerSortingModelFactory.shared(sortings.map((sorting) => sorting.ownLayer)),
      ownOrder: LayerSortingModelFactory.shared(sortings.map((sorting) => sorting.ownOrder)),
      effectiveLayer: LayerSortingModelFactory.shared(sortings.map((sorting) => sorting.layer)),
      effectiveOrder: LayerSortingModelFactory.shared(sortings.map((sorting) => sorting.order)),
      inherited: single === undefined ? null : LayerSortingModelFactory.inheritedOf(single, resolved),
      inheritedFrom: single === undefined ? null : LayerSortingModelFactory.slotSource(state, single, resolved),
    };
  }

  private static inheritedOf(node: SemanticNode, resolved: ReadonlyMap<string, LayerSorting>): { readonly layer: string; readonly order: number }
  {
    const parent = node.parentId === null ? undefined : resolved.get(node.parentId);

    return { layer: parent?.layer ?? DEFAULT_SORTING_LAYER_ID, order: parent?.order ?? DEFAULT_SORTING_ORDER };
  }

  private static slotSource(state: BaseLayerState, node: SemanticNode, resolved: ReadonlyMap<string, LayerSorting>): string | null
  {
    if (resolved.get(node.id)?.ownLayer !== null) {
      return null;
    }

    const byId = SemanticTreeProjector.project(state).byId;
    let parentId = node.parentId;

    while (parentId !== null) {
      const parent = byId.get(parentId);

      if (parent === undefined) {
        return null;
      }

      if (resolved.get(parent.id)?.ownLayer !== null) {
        return parent.name;
      }

      parentId = parent.parentId;
    }

    return null;
  }

  private static shared<T>(values: readonly T[]): MixedValue<T>
  {
    const [first, ...rest] = values;

    if (first === undefined) {
      return MIXED_VALUE;
    }

    return rest.every((value) => value === first) ? first : MIXED_VALUE;
  }
}
