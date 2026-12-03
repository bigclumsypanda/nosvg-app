import type { VectorizeOptions } from "@/Application/Ports/Interfaces/VectorizeOptions";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import type { VectorizeSource } from "@/Application/Ports/Types/VectorizeSource";

import type { TraceImportRecord } from "./TraceImportRecord";
import type { TraceOrigin } from "./TraceOrigin";

export interface TraceSession
{
  readonly handle: string;
  readonly trace: VectorizeTrace;
  readonly source: VectorizeSource;
  readonly options?: VectorizeOptions;
  readonly label: string;
  readonly origin?: TraceOrigin;
  readonly lastImport?: TraceImportRecord;
}
