import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { Pack } from "@/Domain/Project/Interfaces/Pack";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";

import type { LayerTreeItem } from "./Interfaces/LayerTreeItem";
import type { PackLayerContext } from "./Interfaces/PackLayerContext";
import type { PackTreeItem } from "./Interfaces/PackTreeItem";
import { LayersTreeAdapter } from "./LayersTreeAdapter";

export class PackTreeAdapter
{
  static readonly frameNodePrefix = "frame:";

  static frameNodeId(frameId: string): string
  {
    return `${PackTreeAdapter.frameNodePrefix}${frameId}`;
  }

  static layerNodeId(frameId: string, layerId: string): string
  {
    return `${frameId}:${layerId}`;
  }

  static isFrameNodeId(id: string): boolean
  {
    return id.startsWith(PackTreeAdapter.frameNodePrefix);
  }

  static frameIdOf(nodeId: string): string | null
  {
    if (PackTreeAdapter.isFrameNodeId(nodeId)) {
      return nodeId.slice(PackTreeAdapter.frameNodePrefix.length);
    }

    const separator = nodeId.indexOf(":");

    if (separator <= 0) {
      return null;
    }

    return nodeId.slice(0, separator);
  }

  static layerIdOf(nodeId: string): string | null
  {
    if (PackTreeAdapter.isFrameNodeId(nodeId)) {
      return null;
    }

    const separator = nodeId.indexOf(":");

    if (separator <= 0 || separator + 1 >= nodeId.length) {
      return null;
    }

    return nodeId.slice(separator + 1);
  }

  static project(pack: Pack, frames: readonly Frame[], trees: ReadonlyMap<string, SemanticTree>, sortingLayers: readonly SortingLayer[] = []): readonly PackTreeItem[]
  {
    const byId = new Map(frames.map((frame) => [frame.id as string, frame]));
    const items: PackTreeItem[] = [];

    for (const frameId of pack.frameOrder) {
      const frame = byId.get(frameId);

      if (frame === undefined) {
        continue;
      }

      const tree = trees.get(frameId);
      const layers = tree === undefined ? [] : LayersTreeAdapter.project(tree);
      const visible = layers.flatMap((layer) => layer.id === BASE_LAYER_ID ? (layer.children ?? []) : [layer]);

      items.push({
        id: PackTreeAdapter.frameNodeId(frameId),
        name: frame.name,
        tags: [],
        locked: false,
        visible: true,
        semanticType: "group",
        kind: "frame",
        frameId: frameId,
        layerId: null,
        detail: `${Math.round(frame.rect.width)} × ${Math.round(frame.rect.height)}`,
        sorting: null,
        children: visible.length === 0 ? null : visible.map((layer) => PackTreeAdapter.toPackLayer({ frameId, manifest: frame.content.manifest, sortingLayers }, layer)),
      });
    }

    return items;
  }

  static matchesFilter(item: PackTreeItem, term: string): boolean
  {
    const normalizedTerm = term.trim().toLocaleLowerCase();

    if (normalizedTerm.length === 0) {
      return true;
    }

    if (item.kind === "frame") {
      return item.name.toLocaleLowerCase().includes(normalizedTerm);
    }

    return LayersTreeAdapter.matchesFilter(item, term);
  }

  static countFilterMatches(items: readonly PackTreeItem[], term: string): number
  {
    return items.reduce((count, item) =>
      count
      + (PackTreeAdapter.matchesFilter(item, term) ? 1 : 0)
      + PackTreeAdapter.countFilterMatches(item.children ?? [], term), 0);
  }

  private static toPackLayer(context: PackLayerContext, layer: LayerTreeItem): PackTreeItem
  {
    const frameId = context.frameId;

    return {
      id: PackTreeAdapter.layerNodeId(frameId, layer.id),
      name: layer.name,
      tags: layer.tags,
      locked: layer.locked,
      visible: layer.visible,
      semanticType: layer.semanticType,
      kind: "layer",
      frameId,
      layerId: layer.id,
      detail: null,
      sorting: PackTreeAdapter.sortingLabel(context, layer.id),
      children: layer.children === null ? null : layer.children.map((child) => PackTreeAdapter.toPackLayer(context, child)),
    };
  }

  private static sortingLabel(context: PackLayerContext, layerId: string): string | null
  {
    const record = context.manifest.layers[layerId];

    if (record?.sortingLayer === undefined && record?.sortingOrder === undefined) {
      return null;
    }

    const catalog = SortingLayerCatalog.normalize(context.sortingLayers);
    const slot = record.sortingLayer === undefined ? null : SortingLayerCatalog.find(catalog, SortingLayerCatalog.effectiveId(catalog, record.sortingLayer))?.name ?? null;
    const parts = [slot, record.sortingOrder === undefined ? null : String(record.sortingOrder)].filter((part): part is string => part !== null);

    return parts.join(" · ");
  }
}
