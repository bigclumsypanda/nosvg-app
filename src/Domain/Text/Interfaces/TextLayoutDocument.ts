import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

export interface TextLayoutDocument
{
  readonly artwork: SvgTree;
  readonly manifest: NoSvgManifest;
}
