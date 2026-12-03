import { SORTING_LAYER_ID_PATTERN, SORTING_LAYER_LIMITS } from "../Config/SortingLayerLimits";
import type { LayerSortingPatch } from "../Interfaces/LayerSortingPatch";
import { SortingLayerCatalog } from "./SortingLayerCatalog";

export class LayerSortingPatchValidator
{
  static issue(patch: LayerSortingPatch): string | null
  {
    if (patch.sortingLayer === undefined && patch.sortingOrder === undefined) {
      return "send sortingLayer and/or sortingOrder";
    }

    if (typeof patch.sortingLayer === "string" && !SORTING_LAYER_ID_PATTERN.test(patch.sortingLayer)) {
      return `'${patch.sortingLayer}' is not a sorting layer id`;
    }

    if (typeof patch.sortingOrder === "number" && !SortingLayerCatalog.isValidOrder(patch.sortingOrder)) {
      return `sortingOrder must be an integer in -${SORTING_LAYER_LIMITS.maxOrder}..${SORTING_LAYER_LIMITS.maxOrder}`;
    }

    return null;
  }
}
