import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

export interface PaintedFrame
{
  readonly sortingLayers: readonly SortingLayer[];
  readonly markup: string;
}
