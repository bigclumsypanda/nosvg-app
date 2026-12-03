import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { DOCUMENT_READ_BUDGETS, WHOLE_DOCUMENT_ID } from "../Config/DocumentReadBudgets";
import type { CachedProjection } from "../Interfaces/CachedProjection";
import type { DocumentReadRuntime } from "../Interfaces/DocumentReadRuntime";
import type { TreeNodeProjection } from "../Interfaces/TreeNodeProjection";
import { DocumentReadEncoding } from "../Models/DocumentReadEncoding";
import { DocumentReadFailures } from "../Models/DocumentReadFailures";
import { DocumentReadTreeProjector } from "../Models/DocumentReadTreeProjector";
import { WholeDocumentScope } from "../Models/WholeDocumentScope";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentReadTreeHandler
{
  static create(runtime: DocumentReadRuntime): NoSvgToolHandler
  {
    const { snapshot, now, report } = runtime;

    let wholeTreeCache:
      | CachedProjection<{
        nodes: readonly TreeNodeProjection[];
        totalInScope: number;
      }>
      | null = null;

    return (input) => {
      const startedAt = now();
      const current = snapshot();
      const rootId = input["rootId"] as string | undefined;
      const depth = input["depth"] as number | undefined;
      const limit = input["limit"] as number | undefined;
      const wholeDocument = rootId === undefined || WholeDocumentScope.isWholeDocumentId(rootId);
      const maxNodes = wholeDocument ? DOCUMENT_READ_BUDGETS.wholeDocumentTreeMaxNodes : DOCUMENT_READ_BUDGETS.treeMaxNodes;
      const maxChars = wholeDocument ? DOCUMENT_READ_BUDGETS.wholeDocumentTreeMaxChars : DOCUMENT_READ_BUDGETS.treeMaxChars;
      const nodeLimit = Math.min(limit ?? maxNodes, maxNodes);

      if (rootId !== undefined && !WholeDocumentScope.isWholeDocumentId(rootId) && !SvgNavigation.isManagedId(rootId)) {
        return Promise.resolve({
          ok: false as const,
          error: `rootId '${rootId}' is not a managed layer id; re-read get_document_summary and retry with a current id`,
        });
      }

      const tree = SvgTreeParser.parse(current.artwork);

      if (rootId !== undefined && !wholeDocument) {
        const semantic = SemanticTreeProjector.project({ artwork: tree, manifest: current.manifest });

        if (!semantic.byId.has(rootId)) {
          return Promise.resolve(DocumentReadFailures.missingLayer(rootId, current.revision));
        }
      }

      const respond = (projected: readonly TreeNodeProjection[], totalInScope: number, traversalCapped: boolean): { ok: true; summary: string; revision: number; data: unknown } => {
        const nodeTruncated = traversalCapped || totalInScope > projected.length;
        let visible = projected;

        for (;;) {
          const charTruncated = visible.length < projected.length;
          const truncated = nodeTruncated || charTruncated;

          const data: Record<string, unknown> = {
            revision: current.revision,
            rootId: rootId ?? WHOLE_DOCUMENT_ID,
            depth: depth ?? null,
            nodes: visible,
            nodeCount: visible.length,
            totalInScope,
            diagnostics: { durationMs: Math.max(0, now() - startedAt), revision: current.revision },
          };

          if (truncated) {
            data["truncated"] = true as const;

            if (charTruncated) {
              data["narrowing"] = "tree exceeds the character budget; re-read with a rootId subtree, a smaller depth or a smaller limit";
            } else {
              data["narrowing"] = "tree exceeds the budget; re-read with a rootId subtree, a smaller depth (for example depth 2) or a smaller limit";
            }
          }

          const sizeBytes = DocumentReadEncoding.utf8ByteLength(JSON.stringify(data));

          if (sizeBytes <= maxChars || visible.length <= 1) {
            if (
              wholeDocument
              && depth === undefined
              && (limit === undefined || limit >= maxNodes)
              && visible.length === projected.length
            ) {
              wholeTreeCache = {
                revision: current.revision,
                value: { nodes: projected, totalInScope },
              };
            }

            report("get_layer_tree", startedAt, sizeBytes, current.revision);

            return {
              ok: true as const,
              summary: truncated ? `layer tree truncated at revision ${current.revision}` : `layer tree at revision ${current.revision} (${visible.length} nodes)`,
              revision: current.revision,
              data,
            };
          }

          visible = visible.slice(0, Math.max(1, Math.floor(visible.length / 2)));
        }
      };

      if (
        wholeDocument
        && depth === undefined
        && (limit === undefined || limit >= maxNodes)
        && wholeTreeCache?.revision === current.revision
      ) {
        const cached = wholeTreeCache.value;

        return Promise.resolve(respond(cached.nodes, cached.totalInScope, false));
      }

      const projection = DocumentReadTreeProjector.project(current, tree, rootId, depth, nodeLimit);

      return Promise.resolve(respond(projection.nodes, projection.totalInScope, projection.traversalCapped));
    };
  }
}
