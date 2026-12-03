import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import { LayerSortingRecord } from "@/Domain/Sorting/Models/LayerSortingRecord";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { DOCUMENT_READ_BUDGETS } from "../Config/DocumentReadBudgets";
import type { DocumentReadSnapshot } from "../Interfaces/DocumentReadSnapshot";
import type { TreeNodeProjection } from "../Interfaces/TreeNodeProjection";
import type { TreeStackFrame } from "../Interfaces/TreeStackFrame";
import { WholeDocumentScope } from "./WholeDocumentScope";

export class DocumentReadTreeProjector
{
  static project(current: DocumentReadSnapshot, tree: SvgTree, rootId: string | undefined, depthLimit: number | undefined, nodeLimit: number): {
    nodes: TreeNodeProjection[];
    totalInScope: number;
    wholeDocument: boolean;
    traversalCapped: boolean;
  }
  {
    const semantic = SemanticTreeProjector.project({ artwork: tree, manifest: current.manifest });
    const wholeDocument = rootId === undefined || WholeDocumentScope.isWholeDocumentId(rootId);

    const scopeRoots = wholeDocument ? [...semantic.roots] : (() => {
      const node = semantic.byId.get(rootId);

      return node === undefined ? null : [node];
    })();

    if (scopeRoots === null) {
      return { nodes: [], totalInScope: 0, wholeDocument, traversalCapped: false };
    }

    const nodes: TreeNodeProjection[] = [];
    let totalInScope = 0;
    let visits = 0;
    let traversalCapped = false;

    const stack: TreeStackFrame[] = scopeRoots
      .map((root, order) => ({
        node: root,
        depth: 0,
        order,
        parentId: wholeDocument ? null : (root.parentId ?? null),
      }))
      .reverse();

    while (stack.length > 0) {
      const frame = stack.pop()!;
      visits += 1;

      if (visits > DOCUMENT_READ_BUDGETS.treeMaxVisits) {
        traversalCapped = true;
        break;
      }

      totalInScope += 1;
      const beyondDepth = depthLimit !== undefined && frame.depth > depthLimit;

      if (!beyondDepth && nodes.length < nodeLimit) {
        let bounds: TreeNodeProjection["bounds"];

        try {
          const measured = BoundsMeasure.forPath(tree, frame.node.path);
          const summarized = BoundsMeasure.summarize(measured.bounds);
          bounds = summarized === null ? null : { ...summarized };
        } catch {
          bounds = null;
        }

        const record = current.manifest.layers[frame.node.id];

        nodes.push({
          id: frame.node.id,
          name: frame.node.name,
          parentId: frame.parentId,
          order: frame.order,
          depth: frame.depth,
          visible: frame.node.visible,
          locked: frame.node.locked,
          bounds,
          parameterNames: [...frame.node.parameterIds],
          ...(record?.description === undefined ? {} : { description: record.description }),
          tags: [...frame.node.tags],
          ...LayerSortingRecord.ownOf(record),
        });
      }

      for (let index = frame.node.children.length - 1; index >= 0; index -= 1) {
        stack.push({
          node: frame.node.children[index]!,
          depth: frame.depth + 1,
          order: index,
          parentId: frame.node.id,
        });
      }
    }

    return { nodes, totalInScope, wholeDocument, traversalCapped };
  }
}
