import { useMemo } from "react";

import { PackTreeAdapter } from "../../Models/Editor/Layers/PackTreeAdapter";
import type { PackTreeLayerMenuActionsInput } from "./Interfaces/PackTreeLayerMenuActionsInput";

export function usePackTreeLayerMenuActions(input: PackTreeLayerMenuActionsInput)
{
  const { mutations, trees, treeRef, selectAfterLayerMutation, startRename } = input;

  return useMemo(() => ({
    onDuplicateLayers: (frameId: string, ids: readonly string[]): void => {
      const created = mutations.duplicateLayers(frameId, ids);

      if (created.length > 0) {
        selectAfterLayerMutation(frameId, created);
      }
    },

    onAddChildLayer: (frameId: string, parentId: string): void => {
      const created = mutations.addChildLayer(frameId, parentId);

      if (created === null) {
        return;
      }

      treeRef.current?.open(PackTreeAdapter.layerNodeId(frameId, parentId));
      selectAfterLayerMutation(frameId, [created]);
      startRename([PackTreeAdapter.layerNodeId(frameId, created)]);
    },

    onMoveLayersInto: (frameId: string, ids: readonly string[], parentId: string): void => {
      const index = trees.get(frameId)?.byId.get(parentId)?.children.length ?? 0;

      if (mutations.moveLayers(frameId, ids, parentId, index)) {
        treeRef.current?.open(PackTreeAdapter.layerNodeId(frameId, parentId));
        selectAfterLayerMutation(frameId, ids);
      }
    },

    onGroupLayers: (frameId: string, ids: readonly string[]): void => {
      const groupId = mutations.groupLayers(frameId, ids);

      if (groupId !== null) {
        selectAfterLayerMutation(frameId, [groupId]);
      }
    },

    onUngroupLayer: (frameId: string, id: string): void => {
      const survivors = mutations.ungroupLayer(frameId, id);

      if (survivors.length > 0) {
        selectAfterLayerMutation(frameId, survivors);
      }
    },

    onDeleteLayers: (frameId: string, ids: readonly string[]): void => {
      const survivor = mutations.deleteLayers(frameId, ids);

      selectAfterLayerMutation(frameId, survivor === null ? [] : [survivor]);
    },
  }), [mutations, selectAfterLayerMutation, startRename, treeRef, trees]);
}
