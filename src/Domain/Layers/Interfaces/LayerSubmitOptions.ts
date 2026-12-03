import type { TransactionSource } from "@/Domain/Transactions/Transaction/Types/TransactionSource";
import type { LayerOperationOptions } from "./LayerOperationOptions";

// AI callers must pass their own `source`/`idempotencyId`: without one a retried AI call applies twice.
export interface LayerSubmitOptions extends LayerOperationOptions
{
  readonly source?: TransactionSource;
  readonly idempotencyId?: string;
  readonly label?: string;
}
