import type { FrameContent } from "@/Domain/Project/Interfaces/FrameContent";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface DrawingLayerMarkupInput
{
  readonly content: Pick<FrameContent, "artwork" | "manifest">;
  readonly layerId: string;
  readonly root: SvgElement;
  readonly sortingLayers: readonly SortingLayer[];
}
