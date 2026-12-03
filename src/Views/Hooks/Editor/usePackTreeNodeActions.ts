import type { TFunction } from "i18next";
import { useMemo } from "react";

import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { PackTreeNodeActions } from "../../Models/Editor/Layers/Interfaces/PackTreeNodeActions";
import { PackTreeAdapter } from "../../Models/Editor/Layers/PackTreeAdapter";

export type PackTreeNodeActionDeps = {
  readonly activeFrameId: FrameId | null;
  readonly toggleVisibility: (frameId: string, layerId: string, visible: boolean) => void;
  readonly toggleLock: (frameId: string, layerId: string, locked: boolean) => void;
  readonly openContextMenu: (id: string, position: { readonly x: number; readonly y: number }, origin?: HTMLElement | null) => void;
  readonly focusFrame: (frameId: string) => void;
};

export function usePackTreeNodeActions(deps: PackTreeNodeActionDeps, t: TFunction): PackTreeNodeActions
{
  const { activeFrameId, toggleVisibility, toggleLock, openContextMenu, focusFrame } = deps;

  return useMemo<PackTreeNodeActions>(() => ({
    collapseLabel: (name) => t("layers.actions.collapseNode", { name }),
    expandLabel: (name) => t("layers.actions.expandNode", { name }),
    hideLabel: (name) => t("layers.actions.hide", { name }),
    showLabel: (name) => t("layers.actions.show", { name }),
    lockLabel: (name) => t("layers.actions.lock", { name }),
    unlockLabel: (name) => t("layers.actions.unlock", { name }),
    renameLabel: (name) => t("layers.actions.renameNode", { name }),
    focusFrameLabel: (name) => t("workspace.focusFrameNamed", { name }),
    sortingLabel: (name, sorting) => t("layers.sortingBadge", { name, sorting }),
    toggleVisibility: (id, visible) => {
      const frameId = PackTreeAdapter.frameIdOf(id);
      const layerId = PackTreeAdapter.layerIdOf(id);

      if (frameId === null || layerId === null) {
        return;
      }

      toggleVisibility(frameId, layerId, visible);
    },
    toggleLock: (id, locked) => {
      const frameId = PackTreeAdapter.frameIdOf(id);
      const layerId = PackTreeAdapter.layerIdOf(id);

      if (frameId === null || layerId === null) {
        return;
      }

      toggleLock(frameId, layerId, locked);
    },
    openContextMenu,
    isFrameActive: (frameId) => frameId === activeFrameId,
    focusFrame,
  }), [activeFrameId, focusFrame, openContextMenu, t, toggleLock, toggleVisibility]);
}
