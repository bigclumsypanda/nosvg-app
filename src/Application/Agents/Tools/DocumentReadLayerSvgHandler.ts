import type { SemanticSubtreeExtractionService } from "@/Application/Documents/Interfaces/SemanticSubtreeExtractionService";
import { SubtreeExtractionServiceFactory } from "@/Application/Documents/Subtree/SubtreeExtractionServiceFactory";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { DOCUMENT_READ_BUDGETS } from "../Config/DocumentReadBudgets";
import type { DocumentReadRuntime } from "../Interfaces/DocumentReadRuntime";
import type { DocumentReadToolDependencies } from "../Interfaces/DocumentReadToolDependencies";
import { DocumentReadCompactSvg } from "../Models/DocumentReadCompactSvg";
import { DocumentReadEncoding } from "../Models/DocumentReadEncoding";
import { DocumentReadFailures } from "../Models/DocumentReadFailures";
import { DocumentReadRevisionGuard } from "../Models/DocumentReadRevisionGuard";
import { EmbeddedRasterVault } from "../Models/EmbeddedRasterVault";
import { WholeDocumentScope } from "../Models/WholeDocumentScope";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentReadLayerSvgHandler
{
  static create(dependencies: DocumentReadToolDependencies, runtime: DocumentReadRuntime): NoSvgToolHandler
  {
    const { snapshot, now, report } = runtime;
    const extraction = dependencies.extraction ?? SubtreeExtractionServiceFactory.create();

    return (input) => {
      const startedAt = now();
      const current = snapshot();
      const stale = DocumentReadRevisionGuard.checkExpectedRevision(input, current.revision);

      if (stale !== null) {
        return Promise.resolve(stale);
      }

      const layerId = input["layerId"] as string;
      const padding = (input["padding"] as number | undefined) ?? 0;

      if (WholeDocumentScope.isWholeDocumentId(layerId)) {
        const svg = EmbeddedRasterVault.elide(DocumentReadCompactSvg.compact(current.artwork));
        const sizeBytes = DocumentReadEncoding.utf8ByteLength(svg);

        if (sizeBytes > DOCUMENT_READ_BUDGETS.wholeDocumentRenderSvgMaxBytes) {
          const error = `whole-document SVG render is ${sizeBytes} bytes, over the `
            + `${DOCUMENT_READ_BUDGETS.wholeDocumentRenderSvgMaxBytes}-byte whole-document budget; `
            + `render one layerId instead (for example the layer from find_layers)`;

          report("get_layer_svg", startedAt, DocumentReadEncoding.utf8ByteLength(error), current.revision);

          return Promise.resolve(DocumentReadFailures.budget(error));
        }

        const data: Record<string, unknown> = {
          revision: current.revision,
          layerId,
          wholeDocument: true as const,
          svg,
          sizeBytes,
          viewBox: { ...current.manifest.canvas.viewBox },
          diagnostics: { durationMs: Math.max(0, now() - startedAt), revision: current.revision },
        };

        report("get_layer_svg", startedAt, DocumentReadEncoding.utf8ByteLength(JSON.stringify(data)), current.revision);

        return Promise.resolve({
          ok: true as const,
          summary: `whole-document SVG at revision ${current.revision}`,
          revision: current.revision,
          data,
        });
      }

      const tree = SvgTreeParser.parse(current.artwork);

      if (SvgNavigation.findByManagedId(tree, layerId) === undefined) {
        return Promise.resolve(DocumentReadFailures.missingLayer(layerId, current.revision));
      }

      let extracted: ReturnType<SemanticSubtreeExtractionService["extract"]>;

      try {
        extracted = extraction.extract({ artwork: current.artwork, manifest: current.manifest, revision: current.revision }, { layerIds: [layerId], policy: "ai", padding });
      } catch (error) {
        if (error instanceof Error && /not found|invalid_selection/.test(error.message)) {
          return Promise.resolve(DocumentReadFailures.missingLayer(layerId, current.revision));
        }

        throw error;
      }

      const svg = EmbeddedRasterVault.elide(extracted.svg);
      const sizeBytes = DocumentReadEncoding.utf8ByteLength(svg);

      if (sizeBytes > DOCUMENT_READ_BUDGETS.renderSvgMaxBytes) {
        const error = `layer '${layerId}' standalone SVG is ${sizeBytes} bytes, over the `
          + `${DOCUMENT_READ_BUDGETS.renderSvgMaxBytes}-byte budget; request a child layer id `
          + `or inspect metadata with get_layer metadataOnly true first`;

        report("get_layer_svg", startedAt, DocumentReadEncoding.utf8ByteLength(error), current.revision);

        return Promise.resolve(DocumentReadFailures.budget(error));
      }

      const data: Record<string, unknown> = {
        revision: extracted.revision,
        layerId,
        svg,
        sizeBytes,
        viewBox: { ...extracted.viewBox },
        bounds: extracted.bounds === null ? null : { ...extracted.bounds },
        warnings: extracted.warnings.map((warning) => ({ ...warning })),
        diagnostics: { durationMs: Math.max(0, now() - startedAt), revision: extracted.revision },
      };

      report("get_layer_svg", startedAt, DocumentReadEncoding.utf8ByteLength(JSON.stringify(data)), extracted.revision);

      return Promise.resolve({
        ok: true as const,
        summary: `standalone SVG for '${layerId}' at revision ${extracted.revision}`,
        revision: extracted.revision,
        data,
      });
    };
  }
}
