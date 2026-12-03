import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";

import { TraceBackground } from "./TraceBackground";
import { TraceImportPlanner } from "./TraceImportPlanner";

export class TracePreviewSvg
{
  static build(trace: VectorizeTrace, transparent: boolean): string
  {
    const shown: VectorizeTrace = transparent ? { ...trace, regions: TraceBackground.strip(trace.regions) } : trace;

    return TraceImportPlanner.plan(shown, "preview", { groups: [], rest: "keep" }).svg;
  }
}
