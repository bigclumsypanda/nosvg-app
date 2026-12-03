import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { DOCUMENT_READ_BUDGETS } from "../Config/DocumentReadBudgets";
import type { DocumentReadRuntime } from "../Interfaces/DocumentReadRuntime";
import { DocumentReadCompactSvg } from "../Models/DocumentReadCompactSvg";
import { DocumentReadEncoding } from "../Models/DocumentReadEncoding";
import { DocumentReadFailures } from "../Models/DocumentReadFailures";
import { DocumentReadLayerMetadata } from "../Models/DocumentReadLayerMetadata";
import { DocumentReadRevisionGuard } from "../Models/DocumentReadRevisionGuard";
import { EmbeddedRasterVault } from "../Models/EmbeddedRasterVault";
import { LayerShapeMap } from "../Models/LayerShapeMap";
import { WholeDocumentScope } from "../Models/WholeDocumentScope";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";

export class DocumentReadLayerHandler
{
  static create(runtime: DocumentReadRuntime): NoSvgToolHandler
  {
    const { snapshot, now, report } = runtime;

    return (input) => {
      const startedAt = now();
      const current = snapshot();
      const stale = DocumentReadRevisionGuard.checkExpectedRevision(input, current.revision);

      if (stale !== null) {
        return Promise.resolve(stale);
      }

      const layerId = input["layerId"] as string;
      const metadataOnly = (input["metadataOnly"] as boolean | undefined) ?? false;
      const maxDepth = input["maxDepth"] as number | undefined;
      const tree = SvgTreeParser.parse(current.artwork);

      if (WholeDocumentScope.isWholeDocumentId(layerId)) {
        const svg = EmbeddedRasterVault.elide(DocumentReadCompactSvg.compact(current.artwork));
        const sizeBytes = DocumentReadEncoding.utf8ByteLength(svg);

        if (!metadataOnly && sizeBytes > DOCUMENT_READ_BUDGETS.wholeDocumentMaxBytes) {
          const error = `whole-document read is ${sizeBytes} bytes, over the `
            + `${DOCUMENT_READ_BUDGETS.wholeDocumentMaxBytes}-byte whole-document budget; `
            + `narrow with get_layer_tree/find_layers and request one layerId, or retry with metadataOnly true`;

          report("get_layer", startedAt, DocumentReadEncoding.utf8ByteLength(error), current.revision);

          return Promise.resolve(DocumentReadFailures.budget(error));
        }

        const semantic = SemanticTreeProjector.project({ artwork: tree, manifest: current.manifest });

        const data: Record<string, unknown> = {
          revision: current.revision,
          layerId,
          wholeDocument: true as const,
          title: current.manifest.document.name,
          layerCount: semantic.byId.size,
          rootIds: semantic.roots.map((node) => node.id),
          ...(metadataOnly ? {} : { svg, sizeBytes }),
          diagnostics: { durationMs: Math.max(0, now() - startedAt), revision: current.revision },
        };

        const totalBytes = DocumentReadEncoding.utf8ByteLength(JSON.stringify(data));
        report("get_layer", startedAt, totalBytes, current.revision);

        return Promise.resolve({
          ok: true as const,
          summary: `whole document at revision ${current.revision}`,
          revision: current.revision,
          data,
        });
      }

      const metadata = DocumentReadLayerMetadata.collect(current, tree, layerId, maxDepth, runtime.sortingLayers());

      if (metadata === null) {
        return Promise.resolve(DocumentReadFailures.missingLayer(layerId, current.revision));
      }

      const shapeId = input["shapeId"] as string | undefined;

      if (shapeId !== undefined) {
        return Promise.resolve(DocumentReadLayerHandler.shape(report, startedAt, current.revision, tree, layerId, shapeId));
      }

      if (metadataOnly) {
        const data: Record<string, unknown> = {
          revision: current.revision,
          layerId,
          metadata,
          diagnostics: { durationMs: Math.max(0, now() - startedAt), revision: current.revision },
        };

        report("get_layer", startedAt, DocumentReadEncoding.utf8ByteLength(JSON.stringify(data)), current.revision);

        return Promise.resolve({
          ok: true as const,
          summary: `layer '${layerId}' metadata at revision ${current.revision}`,
          revision: current.revision,
          data,
        });
      }

      const svg = EmbeddedRasterVault.elide(DocumentReadCompactSvg.fragment(tree, layerId) ?? "");
      const references = EmbeddedRasterVault.elide(DocumentReadCompactSvg.externalReferences(tree, layerId));
      const sizeBytes = DocumentReadEncoding.utf8ByteLength(svg) + DocumentReadEncoding.utf8ByteLength(references);

      if (sizeBytes > DOCUMENT_READ_BUDGETS.layerMaxBytes) {
        return Promise.resolve(DocumentReadLayerHandler.respond(report, startedAt, current.revision, {
          summary:
            `layer '${layerId}' is ${sizeBytes} bytes, over the ${DOCUMENT_READ_BUDGETS.layerMaxBytes}-byte budget: here is its shape map instead; read one shape with shapeId, or split a compound path (parts > 1) with edit_layer_shapes`,
          data: { revision: current.revision, layerId, metadata, sizeBytes, svgOmitted: true, ...DocumentReadLayerHandler.shapeMap(tree, layerId) },
        }));
      }

      const data: Record<string, unknown> = {
        revision: current.revision,
        layerId,
        metadata,
        svg,
        ...(references === "" ? {} : { references }),
        sizeBytes,
        diagnostics: { durationMs: Math.max(0, now() - startedAt), revision: current.revision },
      };

      report("get_layer", startedAt, DocumentReadEncoding.utf8ByteLength(JSON.stringify(data)), current.revision);

      return Promise.resolve({
        ok: true as const,
        summary: `layer '${layerId}' at revision ${current.revision}`,
        revision: current.revision,
        data,
      });
    };
  }

  private static shape(report: DocumentReadRuntime["report"], startedAt: number, revision: number, tree: SvgTree, layerId: string, shapeId: string): NoSvgToolOutcome
  {
    const layer = SvgNavigation.findByManagedId(tree, layerId);
    const found = layer === undefined ? undefined : SvgNavigation.findBySvgId({ root: layer.node, trailing: "" }, shapeId);

    if (layer === undefined || found === undefined || found.path.length === 0) {
      const error = `layer '${layerId}' has no shape with id '${shapeId}'; get_layer lists the ids`;

      report("get_layer", startedAt, DocumentReadEncoding.utf8ByteLength(error), revision);

      return { ok: false, error };
    }

    const path = [...layer.path, ...found.path];
    const svg = EmbeddedRasterVault.elide(DocumentReadCompactSvg.element(found.node));
    const sizeBytes = DocumentReadEncoding.utf8ByteLength(svg);

    if (sizeBytes <= DOCUMENT_READ_BUDGETS.layerMaxBytes) {
      return DocumentReadLayerHandler.respond(report, startedAt, revision, {
        summary: `shape '${shapeId}' of layer '${layerId}' at revision ${revision}`,
        data: { revision, layerId, shapeId, svg, sizeBytes },
      });
    }

    const parts = found.node.name === "path" ? LayerShapeMap.parts(tree, path, found.node) : [];
    const split = `it draws ${parts.length} separate shapes (boxes in parts): split it with edit_layer_shapes and read the part you need`;
    const advice = parts.length > 1 ? split : "it is one shape; edit it by replacing it whole or change its attributes";

    return DocumentReadLayerHandler.respond(report, startedAt, revision, {
      summary: `shape '${shapeId}' is ${sizeBytes} bytes, over the ${DOCUMENT_READ_BUDGETS.layerMaxBytes}-byte budget; ${advice}`,
      data: { revision, layerId, shapeId, sizeBytes, svgOmitted: true, ...(parts.length > 1 ? { parts } : {}) },
    });
  }

  private static shapeMap(tree: SvgTree, layerId: string): Record<string, unknown>
  {
    const layer = SvgNavigation.findByManagedId(tree, layerId);
    const map = layer === undefined ? { shapes: [], truncated: 0 } : LayerShapeMap.of(tree, layer.path, DOCUMENT_READ_BUDGETS.layerShapeMapEntries);

    return { shapes: map.shapes, ...(map.truncated === 0 ? {} : { moreShapes: map.truncated }) };
  }

  private static respond(report: DocumentReadRuntime["report"], startedAt: number, revision: number, result: { readonly summary: string; readonly data: Record<string, unknown> }): NoSvgToolOutcome
  {
    report("get_layer", startedAt, DocumentReadEncoding.utf8ByteLength(JSON.stringify(result.data)), revision);

    return { ok: true, summary: result.summary, revision, data: result.data };
  }
}
