import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

export interface AddressableTextRun
{
  readonly targetId: string;
  readonly operations: readonly DocumentOperation[];
}
