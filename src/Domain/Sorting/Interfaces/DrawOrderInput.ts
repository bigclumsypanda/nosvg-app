import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import type { SortingLayer } from "./SortingLayer";

export interface DrawOrderInput
{
  readonly artwork: SvgTree;
  readonly manifest: NoSvgManifest;
  readonly sortingLayers: readonly SortingLayer[];
}
