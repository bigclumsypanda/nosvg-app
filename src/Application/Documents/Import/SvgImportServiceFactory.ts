import { DocumentIdFactory } from "@/Domain/Document/Models/DocumentIdFactory";
import { BaseLayer } from "@/Domain/Layers/Models/BaseLayer";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import type { IngestResult } from "../Interfaces/IngestResult";
import type { SvgImportDependencies } from "../Interfaces/SvgImportDependencies";
import type { SvgImportReady } from "../Interfaces/SvgImportReady";
import type { SvgImportRequest } from "../Interfaces/SvgImportRequest";
import type { SvgImportService } from "../Interfaces/SvgImportService";
import type { SvgImportSummary } from "../Interfaces/SvgImportSummary";
import { SvgCanvasReader } from "./SvgCanvasReader";
import { SvgImportPreviewRenderer } from "./SvgImportPreviewRenderer";
import { SvgLayerPlanner } from "./SvgLayerPlanner";
import { SvgManifestBuilder } from "./SvgManifestBuilder";

export class SvgImportServiceFactory
{
  static create(dependencies: SvgImportDependencies): SvgImportService
  {
    return {
      async importSvg(request)
      {
        const ingested = await dependencies.ingest.ingestDocument(request.content);

        if (ingested.errors.length > 0) {
          return {
            status: "rejected",
            errors: ingested.errors,
            warnings: ingested.warnings.map((warning) => warning.message),
          };
        }

        return SvgImportServiceFactory.prepareImportedDocument(request, ingested, dependencies.renderer);
      },
    };
  }

  private static async prepareImportedDocument(request: SvgImportRequest, ingested: IngestResult, renderer: SvgImportDependencies["renderer"]): Promise<SvgImportReady>
  {
    const parsed = SvgTreeParser.parse(ingested.svg);
    const canvas = SvgCanvasReader.canvasFromSvg(parsed.root);

    const canonicalTree: SvgTree = {
      root: SvgCanvasReader.normalizeRootAttributes(parsed.root, canvas.canvas),
      trailing: parsed.trailing,
    };

    const plan = SvgLayerPlanner.planLayers(canonicalTree);
    const assigned = SvgLayerPlanner.assignManagedIds(plan.tree, plan.candidates, plan.coarseGrouping);
    const documentId = DocumentIdFactory.create();

    const manifest = SvgManifestBuilder.create({
      documentId,
      name: request.name,
      canvas,
      root: assigned.tree.root,
    });

    const normalized = BaseLayer.ensure({ manifest, artwork: assigned.tree }, {
      reparentRoots: false,
    });

    const artwork = SvgSerializer.serialize(normalized.artwork);
    const normalizedManifest = normalized.manifest;
    const preview = await SvgImportPreviewRenderer.render(renderer, artwork, canvas.canvas.viewBox);

    const warnings = SvgImportServiceFactory.uniqueWarnings([
      ...ingested.warnings.map((warning) => warning.message),
      ...(ingested.compat?.status === "degraded" ? ingested.compat.warnings : []),
      ...canvas.warnings,
      ...preview.warnings,
    ]);

    const summary: SvgImportSummary = {
      sourceName: request.name,
      materialChanges: warnings.length > 0
        || assigned.generatedCount > 0
        || plan.coarseGrouping
        || normalized.artwork !== assigned.tree,
      warnings,
      managedLayerCount: Object.keys(normalizedManifest.layers).length,
      coarseGrouping: plan.coarseGrouping,
      previewReady: preview.bytes !== null,
    };

    return {
      status: "ready",
      documentId,
      manifest: normalizedManifest,
      artwork,
      preview: preview.bytes,
      references: {},
      summary,
    };
  }

  private static uniqueWarnings(warnings: readonly string[]): string[]
  {
    return [...new Set(warnings.filter((warning) => warning.trim().length > 0))];
  }
}
