import type { SvgIngestService } from "@/Application/Documents/Interfaces/SvgIngestService";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { MutationRuntime } from "../../Interfaces/MutationRuntime";
import type { NoSvgToolHandlerContext } from "../../Interfaces/NoSvgToolHandlerContext";
import type { TraceSession } from "./TraceSession";
import type { VectorizationToolContext } from "./VectorizationToolContext";

export interface TraceImportCall
{
  readonly context: VectorizationToolContext;
  readonly ingest: SvgIngestService;
  readonly runtime: MutationRuntime;
  readonly engine: TransactionEngine;
  readonly frameId: string;
  readonly session: TraceSession;
  readonly input: Readonly<Record<string, unknown>>;
  readonly run: NoSvgToolHandlerContext;
}
