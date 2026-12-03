import type { LayerMetadata } from "@/Domain/Document/Interfaces/LayerMetadata";

import type { LayerSortingPatch } from "../Interfaces/LayerSortingPatch";

export class LayerSortingRecord
{
  static apply(record: LayerMetadata, patch: LayerSortingPatch): LayerMetadata
  {
    const next: LayerMetadata = { ...record };

    if (patch.sortingLayer === null) {
      delete next.sortingLayer;
    } else if (patch.sortingLayer !== undefined) {
      next.sortingLayer = patch.sortingLayer;
    }

    if (patch.sortingOrder === null) {
      delete next.sortingOrder;
    } else if (patch.sortingOrder !== undefined) {
      next.sortingOrder = patch.sortingOrder;
    }

    return next;
  }

  static ownOf(record: LayerMetadata | undefined): Pick<LayerMetadata, "sortingLayer" | "sortingOrder">
  {
    return {
      ...(record?.sortingLayer === undefined ? {} : { sortingLayer: record.sortingLayer }),
      ...(record?.sortingOrder === undefined ? {} : { sortingOrder: record.sortingOrder }),
    };
  }

  static pushDown(group: LayerMetadata | undefined, child: LayerMetadata): LayerMetadata
  {
    return {
      ...child,
      ...(child.sortingLayer === undefined && group?.sortingLayer !== undefined ? { sortingLayer: group.sortingLayer } : {}),
      ...(child.sortingOrder === undefined && group?.sortingOrder !== undefined ? { sortingOrder: group.sortingOrder } : {}),
    };
  }
}
