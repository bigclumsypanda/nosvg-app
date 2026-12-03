import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { ImageSourcePlacerDependencies } from "./ImageSourcePlacerDependencies";
import type { MutationRuntime } from "./MutationRuntime";

export interface ImageSourcePlaceCall
{
  readonly dependencies: ImageSourcePlacerDependencies;
  readonly runtime: MutationRuntime;
  readonly engine: TransactionEngine;
  readonly input: Readonly<Record<string, unknown>>;
}
