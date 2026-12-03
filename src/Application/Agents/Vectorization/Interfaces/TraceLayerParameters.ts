import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface TraceLayerParameters
{
  readonly node: SvgElement;
  readonly operations: readonly DocumentOperation[];
  readonly layerIds: ReadonlyMap<string, string>;
  readonly warnings: readonly { readonly code: string; readonly message: string }[];
}
