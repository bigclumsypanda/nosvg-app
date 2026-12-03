import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

export interface GestureUpdateInput
{
  readonly gestureId: string;
  readonly operation: DocumentOperation;
}
