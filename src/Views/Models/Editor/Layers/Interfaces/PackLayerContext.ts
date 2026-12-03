import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

export interface PackLayerContext
{
  readonly frameId: string;
  readonly manifest: NoSvgManifest;
  readonly sortingLayers: readonly SortingLayer[];
}
