import type { TransactionId } from "../../Transaction/Types/TransactionId";

export interface UndoRedoResult
{
  readonly transactionId: TransactionId;
  readonly revision: number;
  readonly summary: string;
  readonly affectedIds: readonly string[];
}
