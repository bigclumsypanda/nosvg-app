import type { TraceOverlapMode } from "../Types/TraceOverlapMode";
import type { TraceRestMode } from "../Types/TraceRestMode";
import type { TraceImportGroup } from "./TraceImportGroup";

export interface TraceImportRequest
{
  readonly groups: readonly TraceImportGroup[];
  readonly rest: TraceRestMode;
  readonly overlaps?: TraceOverlapMode;
}
