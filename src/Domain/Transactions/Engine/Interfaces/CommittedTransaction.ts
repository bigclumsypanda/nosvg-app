import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { TransactionId } from "../../Transaction/Types/TransactionId";
import type { TransactionSource } from "../../Transaction/Types/TransactionSource";

export interface CommittedTransaction
{
  readonly id: TransactionId;
  readonly source: TransactionSource;
  readonly baseRevision: number;
  readonly operations: readonly DocumentOperation[];
  readonly createdAt: string;
  readonly idempotencyId?: string;
  readonly label?: string;
  readonly before: DocumentState;
  readonly after: DocumentState;
  readonly summary: string;
  readonly affectedIds: readonly string[];
  readonly estimatedBytes: number;
}
