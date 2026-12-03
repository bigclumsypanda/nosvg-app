import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { TransactionId } from "../../Transaction/Types/TransactionId";
import type { TransactionSource } from "../../Transaction/Types/TransactionSource";

export interface SubmitInput
{
  readonly id?: TransactionId;
  readonly idempotencyId?: string;
  readonly source: TransactionSource;
  readonly baseRevision: number;
  readonly operations: readonly DocumentOperation[];
  readonly label?: string;
}
