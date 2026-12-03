import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

export interface InspectorEdit
{
  readonly ownerKey: string;
  readonly label: string;
  readonly operations: readonly DocumentOperation[];
}
