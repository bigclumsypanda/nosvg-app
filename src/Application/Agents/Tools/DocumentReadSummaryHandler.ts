import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { DOCUMENT_READ_BUDGETS } from "../Config/DocumentReadBudgets";
import type { CachedProjection } from "../Interfaces/CachedProjection";
import type { DocumentReadRuntime } from "../Interfaces/DocumentReadRuntime";
import type { DocumentReadSnapshot } from "../Interfaces/DocumentReadSnapshot";
import type { DocumentReadToolDependencies } from "../Interfaces/DocumentReadToolDependencies";
import { DocumentReadEncoding } from "../Models/DocumentReadEncoding";
import { DocumentReadStyleHints } from "../Models/DocumentReadStyleHints";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentReadSummaryHandler
{
  static create(dependencies: DocumentReadToolDependencies, runtime: DocumentReadRuntime): NoSvgToolHandler
  {
    const { snapshot, now, report } = runtime;
    let summaryCache: CachedProjection<Record<string, unknown>> | null = null;

    function buildStableSummary(current: DocumentReadSnapshot): Record<string, unknown>
    {
      const tree = SvgTreeParser.parse(current.artwork);
      const semantic = SemanticTreeProjector.project({ artwork: tree, manifest: current.manifest });
      const exportBackground = current.manifest.export?.background;
      const transparent = exportBackground === undefined || exportBackground.transparent;

      return {
        revision: current.revision,
        title: current.manifest.document.name,
        viewBox: { ...current.manifest.canvas.viewBox },
        canvas: {
          width: current.manifest.canvas.width,
          height: current.manifest.canvas.height,
          preserveAspectRatio: current.manifest.canvas.preserveAspectRatio,
        },
        layerCount: semantic.byId.size,
        rootIds: semantic.roots.map((node) => node.id),
        background: {
          transparent,
          ...(transparent || exportBackground?.color === undefined ? {} : { color: exportBackground.color }),
        },
        styleHints: {
          fills: DocumentReadStyleHints.collectDistinctFills(tree, DOCUMENT_READ_BUDGETS.styleHintMaxColors),
        },
      };
    }

    function buildSelection(current: DocumentReadSnapshot): Record<string, unknown>
    {
      const tree = SvgTreeParser.parse(current.artwork);
      const semantic = SemanticTreeProjector.project({ artwork: tree, manifest: current.manifest });
      const selectionIds = [...(dependencies.selection?.() ?? [])];
      const truncatedSelection = selectionIds.length > DOCUMENT_READ_BUDGETS.summaryMaxSelectionIds;
      const keptIds = truncatedSelection ? selectionIds.slice(0, DOCUMENT_READ_BUDGETS.summaryMaxSelectionIds) : selectionIds;
      const selectionNames = keptIds.map((id) => current.manifest.layers[id]?.name ?? semantic.byId.get(id)?.name ?? id);

      const selection: Record<string, unknown> = {
        ids: keptIds,
        names: selectionNames,
      };

      if (truncatedSelection) {
        selection["truncated"] = true;
        selection["total"] = selectionIds.length;
        selection["narrowing"] = "selection is large; inspect one id at a time";
      }

      return selection;
    }

    return (input) => {
      const startedAt = now();
      const current = snapshot();
      void input;

      if (summaryCache?.revision !== current.revision) {
        summaryCache = { revision: current.revision, value: buildStableSummary(current) };
      }

      const stable = summaryCache.value;
      const selection = buildSelection(current);
      const sortingLayers = runtime.sortingLayers().map((layer) => ({ id: layer.id, name: layer.name }));
      const fullRootIds = stable["rootIds"] as readonly string[];
      let visibleRootIds: readonly string[] = fullRootIds;
      let data: Record<string, unknown>;

      for (;;) {
        const rootTruncated = visibleRootIds.length < fullRootIds.length;

        data = {
          ...stable,
          rootIds: [...visibleRootIds],
          sortingLayers,
          selection,
          diagnostics: { durationMs: Math.max(0, now() - startedAt), revision: current.revision },
        };

        if (rootTruncated) {
          data["truncated"] = true as const;
          data["narrowing"] = "summary exceeds the character budget; use get_layer_tree with a rootId/depth/limit to inspect structure";
        }

        if (
          DocumentReadEncoding.utf8ByteLength(JSON.stringify(data)) <= DOCUMENT_READ_BUDGETS.summaryMaxChars
          || visibleRootIds.length <= 1
        ) {
          break;
        }

        visibleRootIds = visibleRootIds.slice(0, Math.max(1, Math.floor(visibleRootIds.length / 2)));
      }

      const sizeBytes = DocumentReadEncoding.utf8ByteLength(JSON.stringify(data));
      report("get_document_summary", startedAt, sizeBytes, current.revision);

      return Promise.resolve({
        ok: true as const,
        summary: `document '${current.manifest.document.name}' at revision ${current.revision}`,
        revision: current.revision,
        data,
      });
    };
  }
}
