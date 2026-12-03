import { SortingLayerError } from "@/Application/Projects/SortingLayers/Models/SortingLayerError";
import { SortingLayerService } from "@/Application/Projects/SortingLayers/Models/SortingLayerService";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { DEFAULT_SORTING_LAYER_ID } from "@/Domain/Sorting/Config/SortingLayerDefaults";

import type { SortingLayerRow } from "../Interfaces/SortingLayerRow";

export class SortingLayerListView
{
  static rows(project: ProjectFile): readonly SortingLayerRow[]
  {
    const layers = SortingLayerService.list(project);
    const usage = SortingLayerService.usage(project);
    const last = layers.length - 1;

    return layers
      .map((layer, index) => ({
        layer,
        depth: index + 1,
        isDefault: layer.id === DEFAULT_SORTING_LAYER_ID,
        usage: usage.get(layer.id) ?? 0,
        canMoveFront: index < last,
        canMoveBack: index > 0,
      }))
      .reverse();
  }

  static errorKey(error: unknown): string
  {
    if (error instanceof SortingLayerError) {
      return `project:sortingLayers.errors.${error.code}`;
    }

    return "project:sortingLayers.errors.generic";
  }
}
