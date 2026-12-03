import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

export interface SortingLayerRow
{
  readonly layer: SortingLayer;
  readonly depth: number;
  readonly isDefault: boolean;
  readonly usage: number;
  readonly canMoveFront: boolean;
  readonly canMoveBack: boolean;
}
