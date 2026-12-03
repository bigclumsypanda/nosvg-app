import type { TransactionId } from "../../Transaction/Types/TransactionId";
import type { TransactionSource } from "../../Transaction/Types/TransactionSource";

export interface CommitResult
{
  readonly transactionId: TransactionId;
  readonly revision: number;
  readonly source: TransactionSource;
  readonly summary: string;
  readonly affectedIds: readonly string[];
  readonly deduplicated: boolean;
}
