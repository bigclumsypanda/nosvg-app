import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TreeApi } from "react-arborist";

import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { LayerTreeItem } from "../../Models/Editor/Layers/Interfaces/LayerTreeItem";
import { PackTreeAdapter } from "../../Models/Editor/Layers/PackTreeAdapter";

export type PackTreeSelectionDeps = {
  readonly treeRef: RefObject<TreeApi<LayerTreeItem> | undefined>;
  readonly treeContainerRef: RefObject<HTMLDivElement | null>;
  readonly activeFrameId: FrameId | null;
  readonly selectedIds: readonly string[];
  readonly trees: ReadonlyMap<string, SemanticTree>;
  readonly nodeIds: ReadonlySet<string>;
  readonly revealSelection: (id: string) => void;
  readonly treePreferenceLoaded: boolean;
  readonly onSelectFrame: (frameId: FrameId) => void;
  readonly onSelectionChange: (ids: readonly string[]) => void;
};

export function usePackTreeSelection(deps: PackTreeSelectionDeps)
{
  const [internalSelection, setInternalSelection] = useState<readonly string[]>([]);
  const propagatedRef = useRef<string | null>(null);

  const validPlainSelection = useMemo(() => {
    if (deps.activeFrameId === null) {
      return [];
    }

    const tree = deps.trees.get(deps.activeFrameId);

    if (tree === undefined) {
      return [];
    }

    return deps.selectedIds.filter((id) => id !== BASE_LAYER_ID && tree.byId.has(id));
  }, [deps.activeFrameId, deps.selectedIds, deps.trees]);

  const applyTreeSelection = useCallback((nextIds: readonly string[]): void => {
    const unique = [...new Set(nextIds)].filter((id) => deps.nodeIds.has(id));
    setInternalSelection(unique);

    if (unique.length === 0) {
      propagatedRef.current = `${deps.activeFrameId as string | null}\u0000`;
      deps.onSelectionChange([]);

      return;
    }

    const last = unique.at(-1) as string;
    const frameId = PackTreeAdapter.frameIdOf(last);

    if (frameId === null) {
      return;
    }

    const plainInFrame: string[] = [];

    for (const id of unique) {
      if (PackTreeAdapter.frameIdOf(id) !== frameId || PackTreeAdapter.isFrameNodeId(id)) {
        continue;
      }

      const layerId = PackTreeAdapter.layerIdOf(id);

      if (layerId !== null) {
        plainInFrame.push(layerId);
      }
    }

    propagatedRef.current = `${frameId}\u0000${plainInFrame.join(",")}`;

    if (frameId !== (deps.activeFrameId as string | null)) {
      deps.onSelectFrame(frameId as FrameId);
    }

    deps.onSelectionChange(plainInFrame);
  }, [deps]);

  useEffect(() => {
    const tree = deps.treeRef.current;

    if (tree === undefined || tree === null || !deps.treePreferenceLoaded) {
      return;
    }

    const signature = `${deps.activeFrameId as string | null}\u0000${validPlainSelection.join(",")}`;

    if (propagatedRef.current === signature) {
      return;
    }

    propagatedRef.current = signature;
    const prefixed = validPlainSelection.map((id) => PackTreeAdapter.layerNodeId(deps.activeFrameId as string, id));
    setInternalSelection(prefixed);

    tree.setSelection({
      ids: prefixed,
      anchor: prefixed[0] ?? null,
      mostRecent: prefixed.at(-1) ?? null,
    });

    const revealId = prefixed.at(-1);

    if (revealId !== undefined) {
      deps.revealSelection(revealId);
    }
  }, [deps, validPlainSelection]);

  const handleTreeSelect = useCallback((nodes: { readonly id: string }[]): void => {
    const treeIds = deps.treeRef.current === undefined || deps.treeRef.current === null ? [] : [...deps.treeRef.current.selectedIds];
    const propsPrefixed = validPlainSelection.map((id) => PackTreeAdapter.layerNodeId(deps.activeFrameId as string, id));

    if (treeIds.length === 0 && propsPrefixed.length > 0) {
      return;
    }

    applyTreeSelection(treeIds.length > 0 ? treeIds : nodes.map((node) => node.id));
  }, [applyTreeSelection, deps, validPlainSelection]);

  const focusTreeRow = useCallback((id: string | null, fallbackOrigin: HTMLElement | null = null): void => {
    requestAnimationFrame(() => {
      const container = deps.treeContainerRef.current;

      if (id !== null && container !== null) {
        const row = container.querySelector<HTMLElement>(`[data-layer-id="${CSS.escape(id)}"]`);

        if (row !== null) {
          row.focus();

          return;
        }
      }

      if (fallbackOrigin !== null && fallbackOrigin.isConnected) {
        fallbackOrigin.focus();
      }
    });
  }, [deps]);

  const activePlainSelection = useMemo(() =>
    internalSelection
      .filter((id) => !PackTreeAdapter.isFrameNodeId(id) && PackTreeAdapter.frameIdOf(id) === (deps.activeFrameId as string | null))
      .map((id) => PackTreeAdapter.layerIdOf(id) as string), [deps.activeFrameId, internalSelection]);

  return {
    internalSelection,
    validPlainSelection,
    activePlainSelection,
    applyTreeSelection,
    handleTreeSelect,
    focusTreeRow,
  };
}
