import { MutationIdSlug } from "@/Application/Agents/Models/MutationIdSlug";
import { DEFAULT_SORTING_LAYER_ID } from "@/Domain/Sorting/Config/SortingLayerDefaults";
import { SORTING_LAYER_LIMITS } from "@/Domain/Sorting/Config/SortingLayerLimits";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";

import type { SortingLayerDraft } from "../Interfaces/SortingLayerDraft";
import { SortingLayerError } from "./SortingLayerError";

export class SortingLayerListPlanner
{
  static plan(current: readonly SortingLayer[], drafts: readonly SortingLayerDraft[]): readonly SortingLayer[]
  {
    if (drafts.length > SORTING_LAYER_LIMITS.maxLayers) {
      throw new SortingLayerError("limit", `at most ${SORTING_LAYER_LIMITS.maxLayers} sorting layers are allowed`);
    }

    const known = new Map(current.map((layer) => [layer.id, layer]));
    const taken = new Set([...current.map((layer) => layer.id), ...drafts.flatMap((draft) => draft.id === undefined ? [] : [draft.id])]);
    const names = new Set<string>();
    const planned: SortingLayer[] = [];

    for (const draft of drafts) {
      const layer = SortingLayerListPlanner.resolve(draft, known, taken);
      const key = layer.name.toLocaleLowerCase();

      if (names.has(key)) {
        throw new SortingLayerError("duplicate-name", `sorting layer name '${layer.name}' is used twice`);
      }

      if (planned.some((existing) => existing.id === layer.id)) {
        throw new SortingLayerError("duplicate-name", `sorting layer '${layer.id}' is listed twice`);
      }

      names.add(key);
      planned.push(layer);
    }

    if (!planned.some((layer) => layer.id === DEFAULT_SORTING_LAYER_ID)) {
      throw new SortingLayerError("default-required", `the '${DEFAULT_SORTING_LAYER_ID}' sorting layer cannot be removed`);
    }

    return planned;
  }

  private static resolve(draft: SortingLayerDraft, known: ReadonlyMap<string, SortingLayer>, taken: Set<string>): SortingLayer
  {
    const name = draft.name.trim();

    if (!SortingLayerCatalog.isValidName(name)) {
      throw new SortingLayerError("invalid-name", `sorting layer names are 1..${SORTING_LAYER_LIMITS.maxNameLength} characters`);
    }

    if (draft.id === undefined) {
      return { id: SortingLayerListPlanner.mintId(name, taken), name };
    }

    const existing = known.get(draft.id);

    if (existing === undefined) {
      throw new SortingLayerError("unknown-layer", `sorting layer '${draft.id}' does not exist; omit id to create a new one`);
    }

    if (existing.id === DEFAULT_SORTING_LAYER_ID) {
      return existing;
    }

    return { id: existing.id, name };
  }

  private static mintId(name: string, taken: Set<string>): string
  {
    const slug = MutationIdSlug.slug(name).slice(0, 40).replace(/[^a-z0-9-]/g, "-").replace(/-+$/, "");
    const base = slug.length > 0 && slug !== "layer" ? slug : "sorting-layer";
    let candidate = base;
    let suffix = 2;

    while (taken.has(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }

    taken.add(candidate);

    return candidate;
  }
}
