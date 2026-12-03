import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

export interface BaseLayerState
{
  readonly manifest: NoSvgManifest;
  readonly artwork: SvgTree;
}
