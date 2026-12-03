import type { SvgIngestService } from "@/Application/Documents/Interfaces/SvgIngestService";
import type { VectorizationEnginePort } from "@/Application/Ports/Interfaces/VectorizationEnginePort";

import type { TraceSessionStore } from "../Models/TraceSessionStore";

export interface VectorizationToolDependencies
{
  readonly engine: VectorizationEnginePort;
  readonly sessions: TraceSessionStore;
  readonly ingest: SvgIngestService;
}
