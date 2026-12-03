import type { VectorizationEnginePort } from "@/Application/Ports/Interfaces/VectorizationEnginePort";
import type { VectorizeSource } from "@/Application/Ports/Types/VectorizeSource";

import type { TraceDialogSettings } from "../Interfaces/TraceDialogSettings";
import type { TracePreview } from "../Interfaces/TracePreview";
import { TraceBackground } from "./TraceBackground";
import { TracePreviewSvg } from "./TracePreviewSvg";

export class TracePreviewRuns
{
  private readonly engine: VectorizationEnginePort;
  private readonly now: () => number;
  private running: string | null = null;

  constructor(engine: VectorizationEnginePort, now: () => number = () => performance.now())
  {
    this.engine = engine;
    this.now = now;
  }

  async run(source: VectorizeSource, settings: TraceDialogSettings): Promise<TracePreview | null>
  {
    this.cancel();

    const requestId = crypto.randomUUID();
    const startedAt = this.now();

    this.running = requestId;

    try {
      const trace = await this.engine.analyzeVectorization({
        source,
        options: { detail: settings.detail },
        requestId,
      });

      if (this.running !== requestId) {
        return null;
      }

      const svg = TracePreviewSvg.build(trace, settings.transparent);

      return {
        trace,
        svg,
        regions: (settings.transparent ? TraceBackground.strip(trace.regions) : trace.regions).length,
        svgBytes: new TextEncoder().encode(svg).length,
        milliseconds: Math.round(this.now() - startedAt),
      };
    } catch (error) {
      if (this.running !== requestId) {
        return null;
      }

      throw error;
    } finally {
      if (this.running === requestId) {
        this.running = null;
      }
    }
  }

  cancel(): void
  {
    const running = this.running;

    this.running = null;

    if (running !== null) {
      void this.engine.cancelVectorization(running).catch(() => undefined);
    }
  }
}
