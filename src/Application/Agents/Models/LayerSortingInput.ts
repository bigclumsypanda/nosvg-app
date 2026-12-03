import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

export class LayerSortingInput
{
  static operation(layerId: string, input: Readonly<Record<string, unknown>>, sortingLayers: readonly SortingLayer[]): DocumentOperation | null
  {
    const requestedLayer = input["sortingLayer"];
    const requestedOrder = input["sortingOrder"];

    if (requestedLayer === undefined && requestedOrder === undefined) {
      return null;
    }

    return {
      type: "set_layer_sorting",
      layerId,
      ...(requestedLayer === undefined ? {} : { sortingLayer: LayerSortingInput.layerId(requestedLayer, sortingLayers) }),
      ...(requestedOrder === undefined ? {} : { sortingOrder: typeof requestedOrder === "number" ? requestedOrder : null }),
    };
  }

  static fingerprint(input: Readonly<Record<string, unknown>>): Record<string, unknown>
  {
    return {
      sortingLayer: input["sortingLayer"] === undefined ? "(keep)" : input["sortingLayer"],
      sortingOrder: input["sortingOrder"] === undefined ? "(keep)" : input["sortingOrder"],
    };
  }

  private static layerId(requested: unknown, sortingLayers: readonly SortingLayer[]): string | null
  {
    if (typeof requested !== "string") {
      return null;
    }

    const catalog = SortingLayerCatalog.normalize(sortingLayers);
    const found = SortingLayerCatalog.find(catalog, requested);

    if (found === undefined) {
      const known = catalog.map((layer) => `${layer.id} (${layer.name})`).join(", ");

      throw new Error(`unknown sorting layer '${requested}'; the project has: ${known}. Create it first with set_sorting_layers.`);
    }

    return found.id;
  }
}
