import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

export interface SemanticSubtreeSource
{
  readonly artwork: SvgTree | string;
  readonly manifest: NoSvgManifest;
  readonly revision: number;
}
