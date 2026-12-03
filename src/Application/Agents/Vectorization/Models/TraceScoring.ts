import { SubtreeExtractionServiceFactory } from "@/Application/Documents/Subtree/SubtreeExtractionServiceFactory";
import type { VectorizeComparison } from "@/Application/Ports/Interfaces/VectorizeComparison";
import { DrawOrderRendering } from "@/Application/Rendering/DrawOrder/DrawOrderRendering";
import { RenderFontSettings } from "@/Application/Rendering/Fonts/RenderFontSettings";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import { DocumentReadEncoding } from "../../Models/DocumentReadEncoding";
import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceCall } from "../Interfaces/TraceCall";
import type { TraceImportRecord } from "../Interfaces/TraceImportRecord";
import type { TraceSession } from "../Interfaces/TraceSession";
import type { VectorizationToolContext } from "../Interfaces/VectorizationToolContext";
import { TraceEngineCalls } from "./TraceEngineCalls";
import { TraceSourceView } from "./TraceSourceView";

export class TraceScoring
{
  private static readonly extraction = SubtreeExtractionServiceFactory.create();

  static async score(
    context: VectorizationToolContext,
    input: { readonly session: TraceSession; readonly imported: TraceImportRecord; readonly engine: TransactionEngine; readonly layerIds: readonly string[]; readonly heatmap: boolean },
    signal: AbortSignal | undefined,
  ): Promise<TraceCall<VectorizeComparison>>
  {
    const { session, imported, engine } = input;
    const painted = DrawOrderRendering.document({ artwork: engine.artwork, manifest: engine.manifest }, context.sortingLayers());

    const extracted = TraceScoring.extraction.extract({ ...painted.document, revision: engine.revision }, {
      layerIds: [...DrawOrderRendering.expandIds(input.layerIds, painted.aliases)],
      policy: "ai",
    });

    const size = TraceScoring.size(session);
    const svg = TraceSourceView.render(extracted.svg, imported.sourceToFrame, session.trace.width, session.trace.height);

    const rendered = await context.renderer.renderPng({
      svg,
      sanitized: true,
      revision: engine.revision,
      width: size.width,
      height: size.height,
      background: { kind: "transparent" },
      fonts: await RenderFontSettings.forMarkup(svg),
      purpose: "ai",
      ...(signal === undefined ? {} : { signal }),
    });

    return new TraceEngineCalls(context, signal).compare(session, DocumentReadEncoding.encodeBase64(rendered.bytes), input.heatmap);
  }

  private static size(session: TraceSession): { readonly width: number; readonly height: number }
  {
    const { width, height } = session.trace;
    const longest = Math.max(width, height);

    if (longest <= VECTORIZATION_LIMITS.engineAnalysisSide) {
      return { width, height };
    }

    const scale = longest / VECTORIZATION_LIMITS.engineAnalysisSide;

    return { width: Math.max(1, Math.round(width / scale)), height: Math.max(1, Math.round(height / scale)) };
  }
}
