import { FrameSvgImportOperations } from "@/Application/Documents/Import/FrameSvgImportOperations";
import { FrameSvgImportPlanner } from "@/Application/Documents/Import/FrameSvgImportPlanner";
import type { SvgIngestService } from "@/Application/Documents/Interfaces/SvgIngestService";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import type { LayerMetadata } from "@/Domain/Document/Interfaces/LayerMetadata";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import type { MutationRuntime } from "../../Interfaces/MutationRuntime";
import { MutationFailures } from "../../Models/MutationFailures";
import { RequestedParentIdNormalizer } from "../../Models/RequestedParentIdNormalizer";
import { DocumentMutationRuntime } from "../../Tools/DocumentMutationRuntime";
import { ImageSourcePlacer } from "../../Tools/ImageSourcePlacer";
import type { ChatAttachmentFit } from "../../Types/ChatAttachmentFit";
import type { NoSvgToolHandler } from "../../Types/NoSvgToolHandler";
import type { NoSvgToolOutcome } from "../../Types/NoSvgToolOutcome";
import { VECTORIZATION_LIMITS, VECTORIZATION_TOOL_CONFIG } from "../Config/VectorizationToolConfig";
import type { TraceImportCall } from "../Interfaces/TraceImportCall";
import type { TraceImportGroup } from "../Interfaces/TraceImportGroup";
import type { TraceImportPlan } from "../Interfaces/TraceImportPlan";
import type { TraceImportRecord } from "../Interfaces/TraceImportRecord";
import type { VectorizationToolContext } from "../Interfaces/VectorizationToolContext";
import { TraceEngineCalls } from "../Models/TraceEngineCalls";
import { TraceFrameMapping } from "../Models/TraceFrameMapping";
import { TraceHiddenLayers } from "../Models/TraceHiddenLayers";
import { TraceHiddenUnderlayWarning } from "../Models/TraceHiddenUnderlayWarning";
import { TraceImportDropWarning } from "../Models/TraceImportDropWarning";
import { TraceImportLink } from "../Models/TraceImportLink";
import { TraceImportParameters } from "../Models/TraceImportParameters";
import { TraceImportPlacement } from "../Models/TraceImportPlacement";
import { TraceImportPlanError } from "../Models/TraceImportPlanError";
import { TraceImportPlanner } from "../Models/TraceImportPlanner";
import { TraceImportSummary } from "../Models/TraceImportSummary";
import { TraceOutlineSharing } from "../Models/TraceOutlineSharing";
import { TracePaperWarning } from "../Models/TracePaperWarning";
import { TraceScoring } from "../Models/TraceScoring";
import { TraceSessionLookup } from "../Models/TraceSessionLookup";
import { TraceSimplifyWarning } from "../Models/TraceSimplifyWarning";
import { TraceUnnamedCoreWarning } from "../Models/TraceUnnamedCoreWarning";
import type { TraceRestMode } from "../Types/TraceRestMode";

export class TraceImportHandler
{
  static create(context: VectorizationToolContext, ingest: SvgIngestService): NoSvgToolHandler
  {
    const runtimes = new Map<TransactionEngine, MutationRuntime>();

    return async (input, run) => {
      const session = TraceSessionLookup.find(context, input["handle"]);

      if ("error" in session) {
        return { ok: false, error: session.error };
      }

      const frame = context.frames.frame(typeof input["frameId"] === "string" ? input["frameId"] : undefined);

      if (!frame.ok) {
        return { ok: false, error: frame.error };
      }

      const runtime = runtimes.get(frame.engine) ?? DocumentMutationRuntime.create({ engine: frame.engine, sortingLayers: context.sortingLayers });
      runtimes.set(frame.engine, runtime);

      return TraceImportHandler.importTrace({ context, ingest, runtime, engine: frame.engine, frameId: frame.frameId, session, input, run });
    };
  }

  private static async importTrace(call: TraceImportCall): Promise<NoSvgToolOutcome>
  {
    const { context, runtime, engine, session, input } = call;
    const toolName = VECTORIZATION_TOOL_CONFIG.importToolName;
    const startedAt = runtime.now();
    const operationId = input["operationId"] as string;
    const baseRevision = input["baseRevision"] as number;
    const origin = session.origin?.frameId === call.frameId ? session.origin : undefined;
    const parentId = RequestedParentIdNormalizer.normalize(input["parentId"]) ?? origin?.parentId ?? BASE_LAYER_ID;
    const groups = input["groups"] as readonly TraceImportGroup[];
    const rest = (input["rest"] as TraceRestMode | undefined) ?? "group";
    const overlaps = input["overlaps"] === "cut" ? "cut" : "keep";
    const onOrigin = origin !== undefined && input["placement"] === undefined ? origin : undefined;
    const { target, fit } = TraceImportHandler.box(input["placement"]);
    const fingerprintPayload = { trace: session.trace.handle, groups, rest, overlaps, parentId, target, fit, name: input["name"] ?? null };
    const replay = runtime.checkReplay(toolName, operationId, fingerprintPayload);

    if (replay !== null) {
      if ("replay" in replay) {
        return runtime.replayStored(toolName, startedAt, operationId, replay.replay);
      }

      runtime.report(toolName, startedAt, engine.revision);

      return MutationFailures.mutationError(replay.conflict);
    }

    try {
      const where = (): { readonly sourceToFrame: Matrix2D; readonly transform: string } => {
        const state = engine.treeState();

        ImageSourcePlacer.assertParent(state.artwork, parentId, state.manifest.layers[parentId]?.locked === true);

        return TraceImportPlacement.resolve({ artwork: state.artwork, frame: state.manifest.canvas.viewBox, parentId, size: session.trace, origin: onOrigin, target, fit });
      };

      const placement = where();
      const viewBox = engine.manifest.canvas.viewBox;
      const frame = { x: viewBox.minX, y: viewBox.minY, width: viewBox.width, height: viewBox.height };
      const outlines = TraceOutlineSharing.auto(session.trace, groups);
      const sharing = await TraceOutlineSharing.apply(session, { groups, rest, overlaps }, outlines, new TraceEngineCalls(context, call.run.signal));
      const plan = TraceImportPlanner.plan(sharing.trace, session.handle, sharing.request, { toFrame: placement.sourceToFrame, frame });
      const source = await TraceImportLink.sourceKey(session.source);
      const imported = await FrameSvgImportPlanner.plan(call.ingest, { content: plan.svg, name: typeof input["name"] === "string" ? input["name"] : VECTORIZATION_TOOL_CONFIG.importLayerName });
      call.run.signal?.throwIfAborted();

      if (!call.run.isCurrent()) {
        return { ok: false, error: "the project or Pack changed while the trace was being imported; nothing was imported" };
      }

      const settled = where();

      if (!TraceImportPlacement.same(settled.sourceToFrame, placement.sourceToFrame)) {
        return { ok: false, error: "the frame changed while the trace was being imported; nothing was imported, call import_trace again" };
      }

      const state = engine.treeState();
      const adoption = FrameSvgImportOperations.adopt({ artwork: state.artwork, plan: imported, transform: settled.transform, parentId, index: null });
      const parameters = TraceImportParameters.apply(adoption, plan.layers, { runtime, manifest: state.manifest });
      const link = TraceImportLink.flags({ source, profile: TraceImportLink.profile, width: session.trace.width, height: session.trace.height, sourceToFrame: settled.sourceToFrame });

      const operations = [
        ...FrameSvgImportOperations.operations(imported, { ...adoption, node: parameters.node }, { parentId, index: null }),
        ...parameters.operations,
        { type: "set_layer_metadata" as const, layerId: adoption.layerId, flags: link },
      ];

      const commit = runtime.submit(baseRevision, operations, operationId);

      const warnings = [
        ...imported.warnings.map((message) => ({ code: "sanitizer", message })),
        ...parameters.warnings,
        ...TraceImportDropWarning.of(plan.dropped),
        ...(call.run.contextKey === VECTORIZATION_TOOL_CONFIG.dialogContextKey ? [] : TracePaperWarning.of(plan.paper)),
        ...TraceSimplifyWarning.of(plan),
        ...TraceUnnamedCoreWarning.of(session.trace, groups, rest),
        ...TraceHiddenUnderlayWarning.of(sharing.trace, plan),
        ...TraceImportHandler.earlierImports(call, source, state.manifest.layers),
        ...TraceImportHandler.hiddenParent(state.artwork, parentId),
        ...plan.cuts
          .filter((cut) => cut.removed >= VECTORIZATION_LIMITS.heavyCut)
          .map((cut) => ({
            code: "heavy-cut",
            message: `the cut took ${Math.round(cut.removed * 100)}% of ${cut.region} away; put ${cut.region} in one group with ${cut.by.slice(0, 3).join(", ")} instead of cutting`,
          })),
      ];

      const finished = runtime.finish(toolName, startedAt, operationId, "create", commit, baseRevision, warnings, fingerprintPayload);

      if (!finished.ok) {
        return finished;
      }

      const record: TraceImportRecord = {
        frameId: call.frameId,
        layerId: adoption.layerId,
        regionLayers: TraceImportHandler.regionLayers(plan, parameters.layerIds, rest === "keep" ? adoption.layerId : null, sharing.trace),
        sourceToFrame: placement.sourceToFrame,
      };

      context.sessions.update(context.scopeKey, { ...sharing.session, lastImport: record });

      if (finished.revision !== finished.previousRevision) {
        context.frames.noteFrameCommit?.(call.frameId, VECTORIZATION_TOOL_CONFIG.importCommitSummary);
      }

      const data = typeof finished.data === "object" && finished.data !== null ? (finished.data as Record<string, unknown>) : {};

      const described = TraceImportSummary.describe({
        plan,
        trace: sharing.trace,
        mapping: new TraceFrameMapping(placement.sourceToFrame),
        layerIds: parameters.layerIds,
        importLayerId: adoption.layerId,
      });

      const ssim = await TraceImportHandler.score(call, record);

      const cut = `${plan.cuts.length === 0 ? "" : `; cut ${plan.cuts.length} covered region${plan.cuts.length === 1 ? "" : "s"} (see cut)`}${TraceOutlineSharing.note(sharing.shared)}`;

      if (ssim === null) {
        return { ...finished, summary: `${finished.summary}${cut}`, data: { ...data, ...described } };
      }

      return { ...finished, summary: `${finished.summary}${cut}; SSIM ${ssim} against the source`, data: { ...data, ...described, ssim } };
    } catch (error) {
      if (error instanceof TraceImportPlanError) {
        return { ok: false, error: error.message };
      }

      return runtime.domainFailure(toolName, startedAt, error);
    }
  }

  private static hiddenParent(artwork: SvgTree, parentId: string): { readonly code: string; readonly message: string }[]
  {
    const hidden = TraceHiddenLayers.hiddenAt(artwork, parentId);

    return hidden === null ? [] : [{
      code: "hidden-parent",
      message: `the import lands inside hidden layer '${hidden}', so it does not show and its SSIM measures an empty render; show it with set_layer_structure {layerId: "${hidden}", visible: true}`,
    }];
  }

  private static earlierImports(call: TraceImportCall, source: string, layers: Readonly<Record<string, LayerMetadata>>): { readonly code: string; readonly message: string }[]
  {
    return TraceImportLink.imports(layers, call.session, source).map((earlier) => ({
      code: "earlier-import",
      message: `an earlier import of this picture (${earlier.layerId}) is still in the frame; delete it if this import replaces it`,
    }));
  }

  private static async score(call: TraceImportCall, record: TraceImportRecord): Promise<number | null>
  {
    const { context, engine } = call;
    const session = context.sessions.get(context.scopeKey, call.session.handle) ?? call.session;

    try {
      const compared = await TraceScoring.score(context, { session, imported: record, engine, layerIds: [record.layerId], heatmap: false }, call.run.signal);
      const ssim = compared.value.ssim;

      context.sessions.update(context.scopeKey, { ...compared.session, lastImport: { ...record, ssim, best: ssim } });

      return ssim;
    } catch {
      return null;
    }
  }

  private static box(placement: unknown): { readonly target: Rect | null; readonly fit: ChatAttachmentFit | null }
  {
    const record = typeof placement === "object" && placement !== null ? (placement as Record<string, unknown>) : {};
    const { x, y, width, height, fit } = record;
    const isBox = typeof x === "number" && typeof y === "number" && typeof width === "number" && typeof height === "number";

    if (isBox) {
      return { target: { x, y, width, height }, fit: "contain" };
    }

    return { target: null, fit: fit === "contain" || fit === "cover" ? fit : null };
  }

  private static regionLayers(plan: TraceImportPlan, layerIds: ReadonlyMap<string, string>, looseLayerId: string | null, trace: VectorizeTrace): Record<string, string>
  {
    const regionLayers: Record<string, string> = {};

    for (const region of trace.regions) {
      const planned = plan.regionLayers[region.id];
      const layerId = planned === undefined ? looseLayerId : layerIds.get(planned) ?? null;

      if (layerId !== null) {
        regionLayers[region.id] = layerId;
      }
    }

    return regionLayers;
  }
}
