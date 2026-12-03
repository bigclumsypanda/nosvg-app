import type { VectorizationToolContext } from "@/Application/Agents/Vectorization/Interfaces/VectorizationToolContext";
import type { RenderPngRequest } from "@/Application/Ports/Interfaces/RenderPngRequest";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

export interface VectorizationHarness
{
  readonly context: VectorizationToolContext;
  readonly engine: TransactionEngine;
  readonly calls: string[];
  readonly renders: RenderPngRequest[];
  readonly dropTrace: () => void;
}
