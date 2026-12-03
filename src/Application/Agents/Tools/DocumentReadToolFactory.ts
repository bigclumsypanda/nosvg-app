import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";

import type { DocumentReadRuntime } from "../Interfaces/DocumentReadRuntime";
import type { DocumentReadToolDependencies } from "../Interfaces/DocumentReadToolDependencies";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { SvgToolName } from "../Types/SvgToolName";
import { DocumentReadFindHandler } from "./DocumentReadFindHandler";
import { DocumentReadLayerHandler } from "./DocumentReadLayerHandler";
import { DocumentReadLayerSvgHandler } from "./DocumentReadLayerSvgHandler";
import { DocumentReadRenderHandler } from "./DocumentReadRenderHandler";
import { DocumentReadSummaryHandler } from "./DocumentReadSummaryHandler";
import { DocumentReadTreeHandler } from "./DocumentReadTreeHandler";

export class DocumentReadToolFactory
{
  static create(dependencies: DocumentReadToolDependencies): Partial<Record<SvgToolName, NoSvgToolHandler>>
  {
    const now = dependencies.now ?? Date.now;

    const runtime: DocumentReadRuntime = {
      snapshot: () => dependencies.source.snapshot(),
      sortingLayers: () => SortingLayerCatalog.normalize(dependencies.sortingLayers?.()),
      now,
      report: (toolName, startedAt, sizeBytes, revision) => {
        dependencies.onDiagnostics?.({
          toolName,
          durationMs: Math.max(0, now() - startedAt),
          sizeBytes,
          revision,
        });
      },
    };

    return {
      get_document_summary: DocumentReadSummaryHandler.create(dependencies, runtime),
      get_layer_tree: DocumentReadTreeHandler.create(runtime),
      find_layers: DocumentReadFindHandler.create(runtime),
      get_layer: DocumentReadLayerHandler.create(runtime),
      get_layer_svg: DocumentReadLayerSvgHandler.create(dependencies, runtime),
      render_layer: DocumentReadRenderHandler.create(dependencies, runtime),
    };
  }
}
