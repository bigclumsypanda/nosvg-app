import { DEFAULT_SORTING_LAYER_ID, DEFAULT_SORTING_LAYER_NAME } from "../Config/SortingLayerDefaults";
import { SORTING_LAYER_ID_PATTERN, SORTING_LAYER_LIMITS } from "../Config/SortingLayerLimits";
import type { SortingLayer } from "../Interfaces/SortingLayer";

export class SortingLayerCatalog
{
  static defaults(): readonly SortingLayer[]
  {
    return [{ id: DEFAULT_SORTING_LAYER_ID, name: DEFAULT_SORTING_LAYER_NAME }];
  }

  static normalize(layers: readonly SortingLayer[] | undefined): readonly SortingLayer[]
  {
    if (layers === undefined || layers.length === 0) {
      return SortingLayerCatalog.defaults();
    }

    if (layers.some((layer) => layer.id === DEFAULT_SORTING_LAYER_ID)) {
      return layers;
    }

    return [...SortingLayerCatalog.defaults(), ...layers];
  }

  static validate(layers: readonly SortingLayer[]): readonly string[]
  {
    const issues: string[] = [];
    const ids = new Set<string>();

    if (layers.length > SORTING_LAYER_LIMITS.maxLayers) {
      issues.push(`at most ${SORTING_LAYER_LIMITS.maxLayers} sorting layers are allowed`);
    }

    if (!layers.some((layer) => layer.id === DEFAULT_SORTING_LAYER_ID)) {
      issues.push(`sorting layer '${DEFAULT_SORTING_LAYER_ID}' is required`);
    }

    for (const layer of layers) {
      if (!SORTING_LAYER_ID_PATTERN.test(layer.id)) {
        issues.push(`sorting layer id '${layer.id}' is invalid`);
      }

      if (ids.has(layer.id)) {
        issues.push(`duplicate sorting layer id '${layer.id}'`);
      }

      ids.add(layer.id);

      if (!SortingLayerCatalog.isValidName(layer.name)) {
        issues.push(`sorting layer '${layer.id}' needs a name of 1..${SORTING_LAYER_LIMITS.maxNameLength} characters`);
      }
    }

    return issues;
  }

  static isValidName(name: string): boolean
  {
    const trimmed = name.trim();

    return trimmed.length > 0 && trimmed.length <= SORTING_LAYER_LIMITS.maxNameLength && trimmed === name;
  }

  static isValidOrder(order: number): boolean
  {
    return Number.isInteger(order) && Math.abs(order) <= SORTING_LAYER_LIMITS.maxOrder;
  }

  static rankOf(layers: readonly SortingLayer[], id: string | undefined): number
  {
    const index = id === undefined ? -1 : layers.findIndex((layer) => layer.id === id);

    if (index >= 0) {
      return index;
    }

    return Math.max(0, layers.findIndex((layer) => layer.id === DEFAULT_SORTING_LAYER_ID));
  }

  static effectiveId(layers: readonly SortingLayer[], id: string): string
  {
    return layers.some((layer) => layer.id === id) ? id : DEFAULT_SORTING_LAYER_ID;
  }

  static find(layers: readonly SortingLayer[], idOrName: string): SortingLayer | undefined
  {
    const byId = layers.find((layer) => layer.id === idOrName);

    if (byId !== undefined) {
      return byId;
    }

    const wanted = idOrName.trim().toLocaleLowerCase();

    return layers.find((layer) => layer.name.toLocaleLowerCase() === wanted);
  }
}
