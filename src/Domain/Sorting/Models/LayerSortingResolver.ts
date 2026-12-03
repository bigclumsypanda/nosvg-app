import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { DEFAULT_SORTING_LAYER_ID, DEFAULT_SORTING_ORDER } from "../Config/SortingLayerDefaults";
import type { LayerSorting } from "../Interfaces/LayerSorting";
import type { SortingKey } from "../Interfaces/SortingKey";
import type { SortingLayer } from "../Interfaces/SortingLayer";
import { SortingLayerCatalog } from "./SortingLayerCatalog";

export class LayerSortingResolver
{
  private readonly manifest: NoSvgManifest;
  private readonly sortingLayers: readonly SortingLayer[];

  constructor(manifest: NoSvgManifest, sortingLayers: readonly SortingLayer[])
  {
    this.manifest = manifest;
    this.sortingLayers = SortingLayerCatalog.normalize(sortingLayers);
  }

  static hasOwnSorting(manifest: NoSvgManifest): boolean
  {
    return Object.values(manifest.layers).some((record) => record.sortingLayer !== undefined || record.sortingOrder !== undefined);
  }

  static sameKey(left: SortingKey, right: SortingKey): boolean
  {
    return left.rank === right.rank && left.order === right.order;
  }

  static compare(left: SortingKey, right: SortingKey): number
  {
    return left.rank - right.rank || left.order - right.order;
  }

  rootKey(): SortingKey
  {
    return { rank: SortingLayerCatalog.rankOf(this.sortingLayers, DEFAULT_SORTING_LAYER_ID), order: DEFAULT_SORTING_ORDER };
  }

  keyOf(element: SvgElement, inherited: SortingKey): SortingKey
  {
    const record = this.recordOf(element);

    if (record === undefined) {
      return inherited;
    }

    return {
      rank: record.sortingLayer === undefined ? inherited.rank : SortingLayerCatalog.rankOf(this.sortingLayers, record.sortingLayer),
      order: record.sortingOrder ?? inherited.order,
    };
  }

  resolveAll(artwork: SvgTree): ReadonlyMap<string, LayerSorting>
  {
    const result = new Map<string, LayerSorting>();
    const root = { layer: DEFAULT_SORTING_LAYER_ID, order: DEFAULT_SORTING_ORDER };

    this.visit(artwork.root, root, result);

    return result;
  }

  private visit(element: SvgElement, inherited: { readonly layer: string; readonly order: number }, result: Map<string, LayerSorting>): void
  {
    let current = inherited;
    const id = SvgNavigation.getAttribute(element, DATA_NOSVG_ID);

    if (id !== undefined && id.length > 0) {
      const record = this.manifest.layers[id];
      const ownLayer = record?.sortingLayer ?? null;
      const ownOrder = record?.sortingOrder ?? null;
      const layer = ownLayer === null ? inherited.layer : SortingLayerCatalog.effectiveId(this.sortingLayers, ownLayer);

      current = { layer, order: ownOrder ?? inherited.order };
      result.set(id, { layer: current.layer, order: current.order, ownLayer, ownOrder });
    }

    for (const child of element.children) {
      if (child.kind === "element") {
        this.visit(child, current, result);
      }
    }
  }

  private recordOf(element: SvgElement): NoSvgManifest["layers"][string] | undefined
  {
    const id = SvgNavigation.getAttribute(element, DATA_NOSVG_ID);

    return id === undefined ? undefined : this.manifest.layers[id];
  }
}
