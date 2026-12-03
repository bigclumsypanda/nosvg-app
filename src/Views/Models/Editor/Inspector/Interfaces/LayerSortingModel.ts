import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

import type { MixedValue } from "../Types/MixedValue";

export interface LayerSortingModel
{
  readonly options: readonly SortingLayer[];
  readonly ownLayer: MixedValue<string | null>;
  readonly ownOrder: MixedValue<number | null>;
  readonly effectiveLayer: MixedValue<string>;
  readonly effectiveOrder: MixedValue<number>;
  readonly inherited: { readonly layer: string; readonly order: number } | null;
  readonly inheritedFrom: string | null;
}
