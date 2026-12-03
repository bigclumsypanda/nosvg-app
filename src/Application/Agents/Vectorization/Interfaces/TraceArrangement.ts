import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";
import type { TraceCutLedger } from "../Models/TraceCutLedger";
import type { TraceArrangedItem } from "../Types/TraceArrangedItem";
import type { TracePlannedLayer } from "./TracePlannedLayer";

export interface TraceArrangement
{
  readonly items: readonly TraceArrangedItem[];
  readonly layers: readonly TracePlannedLayer[];
  readonly rest: readonly VectorizeRegion[];
  readonly ledger: TraceCutLedger;
}
