import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { LayerSortingResolver } from "@/Domain/Sorting/Models/LayerSortingResolver";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import type { DocumentReadSnapshot } from "../Interfaces/DocumentReadSnapshot";

export class DocumentReadLayerMetadata
{
  static collect(current: DocumentReadSnapshot, tree: SvgTree, layerId: string, maxDepth: number | undefined, sortingLayers: readonly SortingLayer[] = []): Record<string, unknown> | null
  {
    const semantic = SemanticTreeProjector.project({ artwork: tree, manifest: current.manifest });
    const node = semantic.byId.get(layerId);

    if (node === undefined) {
      return null;
    }

    const record = current.manifest.layers[layerId];

    const parameters = (record?.params ?? []).map((parameter) => ({
      id: parameter.id,
      name: parameter.name,
      kind: parameter.kind,
      default: parameter.default,
      value: parameter.current ?? parameter.default,
      ...(parameter.constraints === undefined ? {} : { constraints: parameter.constraints }),
      bindings: parameter.bindings.map((binding) => ({ ...binding })),
    }));

    let bounds: { x: number; y: number; width: number; height: number } | null;

    try {
      const measured = BoundsMeasure.forPath(tree, node.path);
      const summarized = BoundsMeasure.summarize(measured.bounds);
      bounds = summarized === null ? null : { ...summarized };
    } catch {
      bounds = null;
    }

    const collectDescendants = (ids: readonly string[], depth: number): readonly string[] => {
      if (maxDepth !== undefined && depth >= maxDepth) {
        return [];
      }

      const out: string[] = [];

      for (const id of ids) {
        const child = semantic.byId.get(id);

        if (child === undefined) {
          continue;
        }

        out.push(child.id);
        out.push(...collectDescendants(child.children.map((entry) => entry.id), depth + 1));
      }

      return out;
    };

    return {
      id: node.id,
      name: node.name,
      parentId: node.parentId,
      visible: node.visible,
      locked: node.locked,
      ...(record?.description === undefined ? {} : { description: record.description }),
      tags: [...node.tags],
      ...DocumentReadLayerMetadata.sorting(current, tree, layerId, sortingLayers),
      bounds,
      parameterNames: [...node.parameterIds],
      parameters,
      managedChildCount: node.children.length,
      descendantIds: collectDescendants(node.children.map((entry) => entry.id), 0),
      ...(node.summary.primitiveCount === undefined ? {} : { primitiveCount: node.summary.primitiveCount }),
    };
  }

  private static sorting(current: DocumentReadSnapshot, tree: SvgTree, layerId: string, sortingLayers: readonly SortingLayer[]): Record<string, unknown>
  {
    const sorting = new LayerSortingResolver(current.manifest, sortingLayers).resolveAll(tree).get(layerId);

    if (sorting === undefined) {
      return {};
    }

    return {
      sorting: {
        sortingLayer: sorting.layer,
        sortingOrder: sorting.order,
        inherited: [...(sorting.ownLayer === null ? ["sortingLayer"] : []), ...(sorting.ownOrder === null ? ["sortingOrder"] : [])],
      },
    };
  }
}
