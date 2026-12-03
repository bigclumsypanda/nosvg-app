import type { NoSvgBoundTool } from "../../Interfaces/NoSvgBoundTool";
import type { ScopedToolSetDependencies } from "../../Interfaces/ScopedToolSetDependencies";
import { ScopedFrameRouting } from "../../Models/ScopedFrameRouting";
import type { ExperimentalToolSetContext } from "../../Types/ExperimentalToolSetContext";
import type { NoSvgToolHandler } from "../../Types/NoSvgToolHandler";
import { VECTORIZATION_TOOL_CONFIG } from "../Config/VectorizationToolConfig";
import type { VectorizationToolContext } from "../Interfaces/VectorizationToolContext";
import type { VectorizationToolDependencies } from "../Interfaces/VectorizationToolDependencies";
import { TraceImportFrame } from "../Models/TraceImportFrame";
import { TraceCompareHandler } from "./TraceCompareHandler";
import { TraceImageHandler } from "./TraceImageHandler";
import { TraceImportHandler } from "./TraceImportHandler";
import { TraceRegionsHandler } from "./TraceRegionsHandler";
import { VectorizationToolDefinitions } from "./VectorizationToolDefinitions";

export class VectorizationToolFactory
{
  static create(context: ExperimentalToolSetContext): readonly NoSvgBoundTool[]
  {
    if (context.kind !== "scoped") {
      return [];
    }

    const { dependencies } = context;
    const { vectorization } = dependencies;

    if (vectorization === undefined) {
      return [];
    }

    const tools = VectorizationToolFactory.toolContext(dependencies, vectorization);

    const handlers: Readonly<Record<string, NoSvgToolHandler>> = {
      trace_outlines: TraceImageHandler.create(tools),
      get_trace_regions: TraceRegionsHandler.create(tools),
      import_trace: TraceImportHandler.create(tools, vectorization.ingest),
      compare_with_source: TraceCompareHandler.create(tools),
    };

    return VectorizationToolDefinitions.create().map((definition) => ({
      ...definition,
      handle: handlers[definition.name] ?? (() => Promise.resolve({ ok: false as const, error: `no handler for '${definition.name}'` })),
      ...(definition.name === VECTORIZATION_TOOL_CONFIG.importToolName ? { completeInput: (input: Record<string, unknown>) => TraceImportFrame.complete(tools, input) } : {}),
    }));
  }

  static toolContext(dependencies: Pick<ScopedToolSetDependencies, "context" | "scope" | "renderer" | "projectFiles">, vectorization: VectorizationToolDependencies): VectorizationToolContext
  {
    return {
      ...vectorization,
      scopeKey: `${dependencies.context.projectId}:${dependencies.scope.packId}`,
      frames: ScopedFrameRouting.frames(dependencies.context, dependencies.scope),
      ...(dependencies.projectFiles === undefined ? {} : { projectFiles: dependencies.projectFiles }),
      renderer: dependencies.renderer,
      sortingLayers: () => dependencies.context.coordinator()?.state.sortingLayers ?? [],
    };
  }
}
