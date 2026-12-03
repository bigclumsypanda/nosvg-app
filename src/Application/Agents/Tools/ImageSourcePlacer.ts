import { FrameSvgImportOperations } from "@/Application/Documents/Import/FrameSvgImportOperations";
import { FrameSvgImportPlanner } from "@/Application/Documents/Import/FrameSvgImportPlanner";
import { RasterLayerSvgBuilder } from "@/Application/Documents/Import/RasterLayerSvgBuilder";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { LayerLockedError } from "@/Domain/Layers/Models/LayerLockedError";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import type { ImageSourcePlaceCall } from "../Interfaces/ImageSourcePlaceCall";
import type { ImageSourcePlacerDependencies } from "../Interfaces/ImageSourcePlacerDependencies";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { ChatAttachmentPlacement } from "../Models/ChatAttachmentPlacement";
import { MutationFailures } from "../Models/MutationFailures";
import { RequestedParentIdNormalizer } from "../Models/RequestedParentIdNormalizer";
import type { ChatAttachmentFit } from "../Types/ChatAttachmentFit";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";
import type { PlaceableImageSource } from "../Types/PlaceableImageSource";
import { DocumentMutationRuntime } from "./DocumentMutationRuntime";

export class ImageSourcePlacer
{
  static create(dependencies: ImageSourcePlacerDependencies): NoSvgToolHandler
  {
    const runtimes = new Map<TransactionEngine, MutationRuntime>();

    const runtimeFor = (engine: TransactionEngine): MutationRuntime => {
      const cached = runtimes.get(engine) ?? DocumentMutationRuntime.create({ engine });
      runtimes.set(engine, cached);

      return cached;
    };

    return async (input) => {
      const frame = dependencies.frame(typeof input["frameId"] === "string" ? input["frameId"] : undefined);

      if (!frame.ok) {
        return { ok: false, error: frame.error };
      }

      const runtime = runtimeFor(frame.engine);
      const outcome = await ImageSourcePlacer.place({ dependencies, runtime, engine: frame.engine, input });
      const committed = outcome.ok && outcome.revision !== undefined && outcome.revision !== outcome.previousRevision;

      if (committed) {
        dependencies.noteFrameCommit?.(frame.frameId, dependencies.commitSummary);
      }

      return outcome;
    };
  }

  private static async place(call: ImageSourcePlaceCall): Promise<NoSvgToolOutcome>
  {
    const { dependencies, runtime, engine, input } = call;
    const { toolName } = dependencies;
    const startedAt = runtime.now();
    const operationId = input["operationId"] as string;
    const baseRevision = input["baseRevision"] as number;
    const parentId = RequestedParentIdNormalizer.normalize(input["parentId"]) ?? BASE_LAYER_ID;
    const target = ImageSourcePlacer.targetBox(input);
    const fit = ImageSourcePlacer.fitOf(input["fit"]);
    const resolved = await dependencies.resolve(input);

    if (!resolved.ok) {
      return { ok: false, error: resolved.error };
    }

    const fingerprintPayload = { source: resolved.sourceKey, parentId, target, fit, name: input["name"] ?? null };
    const replay = runtime.checkReplay(toolName, operationId, fingerprintPayload);

    if (replay !== null) {
      if ("replay" in replay) {
        return runtime.replayStored(toolName, startedAt, operationId, replay.replay);
      }

      runtime.report(toolName, startedAt, engine.revision);

      return MutationFailures.mutationError(replay.conflict);
    }

    try {
      const plan = await FrameSvgImportPlanner.plan(dependencies.ingest, {
        content: ImageSourcePlacer.svgOf(resolved.source),
        name: typeof input["name"] === "string" ? input["name"] : resolved.name,
      });

      const state = engine.treeState();

      ImageSourcePlacer.assertParent(state.artwork, parentId, state.manifest.layers[parentId]?.locked === true);

      const placement = ChatAttachmentPlacement.resolve({ artwork: state.artwork, frame: state.manifest.canvas.viewBox, parentId, source: plan.viewBox, target, fit });
      const placed = FrameSvgImportOperations.build({ artwork: state.artwork, plan, transform: placement.transform, parentId, index: null });
      const commit = runtime.submit(baseRevision, placed.operations, operationId);
      const warnings = plan.warnings.map((message) => ({ code: "sanitizer", message }));
      const finished = runtime.finish(toolName, startedAt, operationId, "create", commit, baseRevision, warnings, fingerprintPayload);
      const data = typeof finished.data === "object" && finished.data !== null ? finished.data : {};

      return { ...finished, data: { ...data, layerId: placed.layerId, placedInto: placement.target, fit: placement.fit, clippedBySlot: placement.intoSlot } };
    } catch (error) {
      return runtime.domainFailure(toolName, startedAt, error);
    }
  }

  static assertParent(artwork: SvgTree, parentId: string, locked: boolean): void
  {
    const parent = SvgNavigation.resolveTarget(artwork, parentId);

    if (parent === undefined) {
      throw new RangeError(`parent layer '${parentId}' does not exist`);
    }

    if (locked) {
      throw new LayerLockedError(parentId);
    }

    if (parent.node.name !== "g") {
      throw new RangeError(`parent '${parentId}' is a single shape, not a group; place into a group layer`);
    }
  }

  private static svgOf(source: PlaceableImageSource): string
  {
    if (source.kind === "svg") {
      return source.data;
    }

    return RasterLayerSvgBuilder.buildEncoded({ mediaType: source.mediaType, dataBase64: source.data, width: source.width, height: source.height });
  }

  private static targetBox(input: Readonly<Record<string, unknown>>): Rect | null
  {
    const { x, y, width, height } = input;

    if (typeof x !== "number" || typeof y !== "number" || typeof width !== "number" || typeof height !== "number") {
      return null;
    }

    return { x, y, width, height };
  }

  private static fitOf(value: unknown): ChatAttachmentFit | null
  {
    if (value === "contain" || value === "cover" || value === "stretch") {
      return value;
    }

    return null;
  }
}
