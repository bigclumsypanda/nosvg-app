import type { TransactionId } from "../../Transaction/Types/TransactionId";
import type { TransactionSource } from "../../Transaction/Types/TransactionSource";

export type TransactionEvent =
  | {
    type: "committed";
    transactionId: TransactionId;
    revision: number;
    summary: string;
    affectedIds: readonly string[];
    source: TransactionSource;
    idempotencyId?: string;
  }
  | {
    type: "undone";
    transactionId: TransactionId;
    revision: number;
    summary: string;
    affectedIds: readonly string[];
    source: TransactionSource;
  }
  | {
    type: "redone";
    transactionId: TransactionId;
    revision: number;
    summary: string;
    affectedIds: readonly string[];
    source: TransactionSource;
  }
  | { type: "gesture_updated"; revision: number }
  // Not a commit: must never be bridged into a document edit, a dirty flag or a recovery snapshot.
  | { type: "state_adopted"; revision: number }
  | { type: "history_pruned"; revision: number; removed: number }
  | { type: "agent_refused"; revision: number; reason: string };
