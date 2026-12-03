import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

export interface FrameSvgImportOperationSet
{
  readonly operations: readonly DocumentOperation[];
  readonly layerId: string;
}
