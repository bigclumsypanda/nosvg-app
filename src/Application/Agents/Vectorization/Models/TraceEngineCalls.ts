import { ImageDimensionProbe } from "@/Application/Chat/Images/ImageDimensionProbe";
import type { VectorizeComparison } from "@/Application/Ports/Interfaces/VectorizeComparison";
import type { VectorizeOptions } from "@/Application/Ports/Interfaces/VectorizeOptions";
import type { VectorizeSharedOutline } from "@/Application/Ports/Interfaces/VectorizeSharedOutline";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import type { VectorizeSource } from "@/Application/Ports/Types/VectorizeSource";

import { DocumentReadEncoding } from "../../Models/DocumentReadEncoding";
import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceCall } from "../Interfaces/TraceCall";
import type { TraceImage } from "../Interfaces/TraceImage";
import type { TraceSession } from "../Interfaces/TraceSession";
import type { VectorizationToolContext } from "../Interfaces/VectorizationToolContext";

export class TraceEngineCalls
{
  private readonly context: VectorizationToolContext;
  private readonly signal: AbortSignal | undefined;

  constructor(context: VectorizationToolContext, signal: AbortSignal | undefined)
  {
    this.context = context;
    this.signal = signal;
  }

  analyze(source: VectorizeSource, options?: VectorizeOptions): Promise<VectorizeTrace>
  {
    return this.cancellable((requestId) => this.context.engine.analyzeVectorization({ source, requestId, ...(options === undefined ? {} : { options }) }));
  }

  marks(session: TraceSession, crop?: readonly [number, number, number, number]): Promise<TraceCall<TraceImage>>
  {
    return this.onTrace(session, async (handle, requestId) => {
      const bytes = await this.context.engine.vectorizationMarks({ handle, maxSide: VECTORIZATION_LIMITS.marksSide, requestId, ...(crop === undefined ? {} : { crop }) });

      return TraceEngineCalls.image(bytes);
    });
  }

  compare(session: TraceSession, renderedPngBase64: string, heatmap: boolean): Promise<TraceCall<VectorizeComparison>>
  {
    return this.onTrace(session, (handle, requestId) => this.context.engine.compareVectorization({ handle, renderedPngBase64, heatmap, requestId }));
  }

  shareOutline(session: TraceSession, outline: string, owners: readonly (readonly string[])[]): Promise<TraceCall<VectorizeSharedOutline>>
  {
    return this.onTrace(session, (handle, requestId) => this.context.engine.shareVectorizationOutline({ handle, outline, owners, requestId }));
  }

  static image(bytes: Uint8Array): TraceImage
  {
    const size = ImageDimensionProbe.probe(bytes);

    return { mediaType: "image/png", dataBase64: DocumentReadEncoding.encodeBase64(bytes), width: size?.width ?? 0, height: size?.height ?? 0 };
  }

  private async onTrace<T>(session: TraceSession, call: (handle: string, requestId: string) => Promise<T>): Promise<TraceCall<T>>
  {
    try {
      return { session, value: await this.cancellable((requestId) => call(session.trace.handle, requestId)) };
    } catch (error) {
      if (!TraceEngineCalls.isDropped(error)) {
        throw error;
      }
    }

    const trace = await this.analyze(session.source, session.options);
    const renewed: TraceSession = { ...session, trace };

    this.context.sessions.update(this.context.scopeKey, renewed);

    return { session: renewed, value: await this.cancellable((requestId) => call(trace.handle, requestId)) };
  }

  private async cancellable<T>(run: (requestId: string) => Promise<T>): Promise<T>
  {
    const requestId = crypto.randomUUID();

    const cancel = (): void => {
      void this.context.engine.cancelVectorization(requestId).catch(() => undefined);
    };

    this.signal?.addEventListener("abort", cancel, { once: true });

    try {
      return await run(requestId);
    } finally {
      this.signal?.removeEventListener("abort", cancel);
    }
  }

  private static isDropped(error: unknown): boolean
  {
    return error instanceof Error && error.message.includes("no longer held");
  }
}
