import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { ScopedSvgToolDependencies } from "../Interfaces/ScopedSvgToolDependencies";
import { FrameTargetResolver } from "../Models/FrameTargetResolver";
import type { CopyCache } from "../Types/CopyCache";
import type { FrameHandlers } from "../Types/FrameHandlers";
import type { HandlerCache } from "../Types/HandlerCache";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";
import type { SvgToolName } from "../Types/SvgToolName";
import { BaseLayerFrameCopyHandler } from "./BaseLayerFrameCopyHandler";
import { CrossFrameLayerCopyHandler } from "./CrossFrameLayerCopyHandler";
import { DocumentMutationToolFactory } from "./DocumentMutationToolFactory";
import { DocumentReadToolFactory } from "./DocumentReadToolFactory";

export class ScopedSvgToolFactory
{
  static create(dependencies: ScopedSvgToolDependencies): FrameHandlers
  {
    const cache: HandlerCache = new Map();
    const copies: CopyCache = new Map();
    const frameCopies = dependencies.duplicateFrame === undefined ? null : new BaseLayerFrameCopyHandler(dependencies.duplicateFrame);
    const handlers: FrameHandlers = {};

    const handlerFor = (toolName: SvgToolName): NoSvgToolHandler => async (input, context) => {
      const explicit = input["frameId"];

      const target = FrameTargetResolver.resolve({
        scope: dependencies.scope,
        ...(typeof explicit === "string" ? { explicitFrameId: explicit } : {}),
        packFrameIds: dependencies.packFrameIds(),
      });

      if (!target.ok) {
        return { ok: false as const, error: target.error };
      }

      const engine = dependencies.engineFor(target.frameId);

      if (engine === null) {
        return { ok: false as const, error: `frame '${target.frameId}' is not part of the active pack` };
      }

      if (toolName === "duplicate_layer") {
        const targetFrameId = input["targetFrameId"];

        if (frameCopies !== null && input["layerId"] === BASE_LAYER_ID && input["move"] !== true && (typeof targetFrameId !== "string" || targetFrameId === target.frameId)) {
          return frameCopies.copy(target.frameId, input["operationId"]);
        }

        const crossFrame = ScopedSvgToolFactory.crossFrameCopy(dependencies, copies, { input, context, sourceFrameId: target.frameId, sourceEngine: engine });

        if (crossFrame !== null) {
          return ScopedSvgToolFactory.bridged(dependencies, String(input["targetFrameId"]), await crossFrame);
        }
      }

      const handlersForFrame = ScopedSvgToolFactory.handlersForFrame(dependencies, cache, target.frameId, engine);
      const handler = handlersForFrame[toolName];

      if (handler === undefined) {
        return { ok: false as const, error: `no domain handler registered for '${toolName}'` };
      }

      return ScopedSvgToolFactory.bridged(dependencies, target.frameId, await handler(input, context));
    };

    for (const name of ScopedSvgToolFactory.readNames()) {
      handlers[name] = handlerFor(name);
    }

    for (const name of ScopedSvgToolFactory.mutationNames()) {
      handlers[name] = handlerFor(name);
    }

    return handlers;
  }

  private static bridged(dependencies: ScopedSvgToolDependencies, frameId: string, outcome: NoSvgToolOutcome): NoSvgToolOutcome
  {
    if (!outcome.ok) {
      return outcome;
    }

    const committed = outcome.revision !== undefined && outcome.revision !== outcome.previousRevision;

    if (committed) {
      dependencies.noteFrameCommit?.(frameId, outcome.summary ?? "Agent edit");
    }

    const data = outcome.data;
    const namesFrame = typeof data === "object" && data !== null && !Array.isArray(data) && !("frameId" in data);

    return namesFrame ? { ...outcome, data: { frameId, ...data } } : outcome;
  }

  private static crossFrameCopy(dependencies: ScopedSvgToolDependencies, copies: CopyCache, call: {
    readonly input: Record<string, unknown>;
    readonly context: Parameters<NoSvgToolHandler>[1];
    readonly sourceFrameId: string;
    readonly sourceEngine: TransactionEngine;
  }): Promise<NoSvgToolOutcome> | null
  {
    const requested = call.input["targetFrameId"];

    if (typeof requested !== "string" || requested === call.sourceFrameId) {
      return null;
    }

    if (!dependencies.packFrameIds().has(requested)) {
      return Promise.resolve({ ok: false as const, error: `frame '${requested}' is not part of the active pack` });
    }

    const target = dependencies.engineFor(requested);

    if (target === null) {
      return Promise.resolve({ ok: false as const, error: `frame '${requested}' is not part of the active pack` });
    }

    const handler = ScopedSvgToolFactory.copyHandlerFor(copies, { key: `${call.sourceFrameId}->${requested}`, source: call.sourceEngine, target });

    return handler(call.input, call.context);
  }

  private static copyHandlerFor(copies: CopyCache, pair: { readonly key: string; readonly source: TransactionEngine; readonly target: TransactionEngine }): NoSvgToolHandler
  {
    const cached = copies.get(pair.key);

    if (cached !== undefined && cached.source === pair.source && cached.target === pair.target) {
      return cached.handler;
    }

    const handler = CrossFrameLayerCopyHandler.create({ source: pair.source, target: pair.target });
    copies.set(pair.key, { source: pair.source, target: pair.target, handler });

    return handler;
  }

  private static handlersForFrame(dependencies: ScopedSvgToolDependencies, cache: HandlerCache, frameId: string, engine: TransactionEngine): FrameHandlers
  {
    const cached = cache.get(frameId);

    if (cached !== undefined && cached.engine === engine) {
      return cached.handlers;
    }

    const built: FrameHandlers = {
      ...DocumentReadToolFactory.create({
        source: {
          snapshot: () => ({ revision: engine.revision, manifest: engine.manifest, artwork: engine.artwork }),
        },
        renderer: dependencies.renderer,
        ...(dependencies.sortingLayers === undefined ? {} : { sortingLayers: dependencies.sortingLayers }),
        ...(dependencies.selection === undefined ? {} : { selection: dependencies.selection }),
      }),
      ...DocumentMutationToolFactory.create({
        engine,
        ...(dependencies.sortingLayers === undefined ? {} : { sortingLayers: dependencies.sortingLayers }),
        ...(dependencies.textMeasurer === undefined ? {} : { textMeasurer: dependencies.textMeasurer }),
      }),
    };

    cache.set(frameId, { engine, handlers: built });

    return built;
  }

  private static readNames(): readonly SvgToolName[]
  {
    return ["get_document_summary", "get_layer_tree", "find_layers", "get_layer", "get_layer_svg", "render_layer"];
  }

  private static mutationNames(): readonly SvgToolName[]
  {
    return [
      "create_layer",
      "replace_layer",
      "patch_layer",
      "edit_layer_shapes",
      "update_layer_attributes",
      "set_layer_parameter",
      "add_layer_parameters",
      "set_layer_structure",
      "delete_layer",
      "duplicate_layer",
      "align_layers",
      "group_layers",
      "ungroup_layer",
      "define_gradient",
      "define_filter",
      "set_document_settings",
    ];
  }
}
