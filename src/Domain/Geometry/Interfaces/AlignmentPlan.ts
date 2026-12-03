import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

export interface AlignmentPlan
{
  readonly operations: readonly DocumentOperation[];
  readonly movedIds: readonly string[];
  readonly unmeasuredIds: readonly string[];
}
