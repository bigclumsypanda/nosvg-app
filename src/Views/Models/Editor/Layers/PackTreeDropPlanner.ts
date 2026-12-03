import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";

import type { PackTreeDrop } from "./Interfaces/PackTreeDrop";
import { LayersTreeAdapter } from "./LayersTreeAdapter";
import { PackTreeAdapter } from "./PackTreeAdapter";

export class PackTreeDropPlanner
{
  static plan(input: {
    readonly trees: ReadonlyMap<string, SemanticTree>;
    readonly frameOrder: readonly string[];
    readonly dragIds: readonly string[];
    readonly parentId: string | null;
    readonly displayIndex: number;
  }): PackTreeDrop
  {
    const draggedFrames: string[] = [];
    const draggedLayers: { readonly frameId: string; readonly layerId: string }[] = [];

    for (const id of input.dragIds) {
      if (PackTreeAdapter.isFrameNodeId(id)) {
        const frameId = PackTreeAdapter.frameIdOf(id);

        if (frameId === null) {
          return { outcome: "rejected", reason: "failed" };
        }

        draggedFrames.push(frameId);

        continue;
      }

      const frameId = PackTreeAdapter.frameIdOf(id);
      const layerId = PackTreeAdapter.layerIdOf(id);

      if (frameId === null || layerId === null) {
        return { outcome: "rejected", reason: "failed" };
      }

      draggedLayers.push({ frameId, layerId });
    }

    if (draggedFrames.length > 0 && draggedLayers.length > 0) {
      return { outcome: "rejected", reason: "failed" };
    }

    if (draggedFrames.length > 0) {
      return PackTreeDropPlanner.planFrameReorder(input.frameOrder, draggedFrames, input.parentId, input.displayIndex);
    }

    return PackTreeDropPlanner.planLayerMove(input, draggedLayers);
  }

  private static planFrameReorder(frameOrder: readonly string[], draggedFrames: readonly string[], parentId: string | null, displayIndex: number): PackTreeDrop
  {
    if (parentId !== null) {
      return { outcome: "rejected", reason: "frame-nesting" };
    }

    const dragged = new Set(draggedFrames);
    const remaining = frameOrder.filter((id) => !dragged.has(id));
    const clamped = Math.max(0, Math.min(displayIndex, remaining.length));

    return {
      outcome: "frame-reorder",
      frameIds: [...remaining.slice(0, clamped), ...draggedFrames, ...remaining.slice(clamped)],
    };
  }

  private static planLayerMove(input: {
    readonly trees: ReadonlyMap<string, SemanticTree>;
    readonly dragIds: readonly string[];
    readonly parentId: string | null;
    readonly displayIndex: number;
  }, draggedLayers: readonly { readonly frameId: string; readonly layerId: string }[]): PackTreeDrop
  {
    if (draggedLayers.length === 0) {
      return { outcome: "rejected", reason: "empty-selection" };
    }

    const frameId = draggedLayers[0]?.frameId;

    if (frameId === undefined || draggedLayers.some((entry) => entry.frameId !== frameId)) {
      return { outcome: "rejected", reason: "cross-frame" };
    }

    const tree = input.trees.get(frameId);

    if (tree === undefined) {
      return { outcome: "rejected", reason: "failed" };
    }

    const layerIds = draggedLayers.map((entry) => entry.layerId);

    if (layerIds.includes(BASE_LAYER_ID)) {
      return { outcome: "rejected", reason: "failed" };
    }

    let parentLayerId: string | null;

    if (input.parentId !== null) {
      if (PackTreeAdapter.isFrameNodeId(input.parentId)) {
        const parentFrameId = PackTreeAdapter.frameIdOf(input.parentId);

        if (parentFrameId !== frameId) {
          return { outcome: "rejected", reason: "cross-frame" };
        }

        parentLayerId = BASE_LAYER_ID;
      } else {
        const parentFrameId = PackTreeAdapter.frameIdOf(input.parentId);
        const parentLayer = PackTreeAdapter.layerIdOf(input.parentId);

        if (parentFrameId !== frameId || parentLayer === null) {
          return { outcome: "rejected", reason: "cross-frame" };
        }

        if (parentLayer === BASE_LAYER_ID) {
          parentLayerId = BASE_LAYER_ID;
        } else {
          parentLayerId = parentLayer;
        }
      }
    } else {
      return { outcome: "rejected", reason: "failed" };
    }

    const check = LayersTreeAdapter.canDrop(tree, layerIds, parentLayerId);

    if (!check.allowed) {
      return { outcome: "rejected", reason: check.reason ?? "failed" };
    }

    return {
      outcome: "layer-move",
      frameId,
      layerIds,
      parentLayerId,
      documentIndex: LayersTreeAdapter.displayDropIndexToDocumentIndex(tree, parentLayerId, input.displayIndex),
    };
  }
}
