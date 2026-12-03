import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";

import type { NoSvgToolOutcome } from "../../Types/NoSvgToolOutcome";
import { VECTORIZATION_TOOL_CONFIG } from "../Config/VectorizationToolConfig";
import type { VectorizationDialogScope } from "../Interfaces/VectorizationDialogScope";
import { TraceImportHandler } from "../Tools/TraceImportHandler";
import type { TraceSourceResolution } from "../Types/TraceSourceResolution";
import { TraceAutoGrouping } from "./TraceAutoGrouping";

export class TraceDialogImport
{
  static async run(
    scope: VectorizationDialogScope,
    input: { readonly source: Extract<TraceSourceResolution, { ok: true }>; readonly trace: VectorizeTrace; readonly frameId: string; readonly transparent: boolean },
    signal: AbortSignal,
  ): Promise<NoSvgToolOutcome>
  {
    const { context } = scope;
    const { source, trace } = input;

    if (!scope.isCurrent()) {
      return { ok: false, error: VECTORIZATION_TOOL_CONFIG.dialogMovedOn };
    }

    const frame = context.frames.frame(source.origin?.frameId ?? input.frameId);

    if (!frame.ok) {
      return { ok: false, error: frame.error };
    }

    const engine = frame.engine;
    const session = context.sessions.remember(context.scopeKey, { trace, source: source.source, label: source.label, ...(source.origin === undefined ? {} : { origin: source.origin }) });
    const request = TraceAutoGrouping.request(trace, input.transparent);
    const handler = TraceImportHandler.create(context, context.ingest);

    const isCurrent = (): boolean => {
      const live = context.frames.frame(frame.frameId);

      return scope.isCurrent() && live.ok && live.engine === engine;
    };

    return handler({
      handle: session.handle,
      frameId: frame.frameId,
      groups: request.groups,
      rest: request.rest,
      name: VECTORIZATION_TOOL_CONFIG.importLayerName,
      operationId: `vectorize-${crypto.randomUUID()}`,
      baseRevision: engine.revision,
    }, { contextKey: VECTORIZATION_TOOL_CONFIG.dialogContextKey, isCurrent, signal });
  }
}
