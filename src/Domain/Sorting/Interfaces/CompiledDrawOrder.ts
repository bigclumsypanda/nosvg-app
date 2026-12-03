import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import type { DrawOrderPart } from "./DrawOrderPart";

export interface CompiledDrawOrder
{
  readonly artwork: SvgTree;
  readonly manifest: NoSvgManifest;
  readonly reordered: boolean;
  readonly aliases: ReadonlyMap<string, readonly string[]>;
  readonly ranks: ReadonlyMap<string, number>;
  readonly parts: ReadonlyMap<string, readonly DrawOrderPart[]>;
}
