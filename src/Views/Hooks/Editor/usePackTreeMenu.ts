import { type MouseEvent as ReactMouseEvent, useCallback, useRef, useState } from "react";

import type { PackTreeMenuTarget } from "../../Models/Editor/Layers/Interfaces/PackTreeMenuTarget";
import { PackTreeAdapter } from "../../Models/Editor/Layers/PackTreeAdapter";

export type PackTreeMenuDeps = {
  readonly internalSelection: readonly string[];
  readonly applyTreeSelection: (ids: readonly string[]) => void;
};

type OpenMenu = {
  readonly target: PackTreeMenuTarget;
  readonly position: { readonly x: number; readonly y: number };
  readonly key: number;
};

export function usePackTreeMenu(deps: PackTreeMenuDeps)
{
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const originRef = useRef<HTMLElement | null>(null);
  const restoreFocusRef = useRef(true);
  const keyRef = useRef(0);

  const show = useCallback((target: PackTreeMenuTarget, position: { readonly x: number; readonly y: number }, origin: HTMLElement | null): void => {
    keyRef.current += 1;
    originRef.current = origin;
    restoreFocusRef.current = true;
    setMenu({ target, position, key: keyRef.current });
  }, []);

  const openContextMenu = useCallback((id: string, position: { readonly x: number; readonly y: number }, origin: HTMLElement | null = null): void => {
    const nextIds = deps.internalSelection.includes(id) ? deps.internalSelection : [id];
    const frameId = PackTreeAdapter.frameIdOf(id);
    deps.applyTreeSelection(nextIds);

    if (frameId === null) {
      return;
    }

    if (PackTreeAdapter.isFrameNodeId(id)) {
      show({ kind: "frame", frameId, nodeId: id }, position, origin);

      return;
    }

    const layerIds = nextIds
      .filter((candidate) => !PackTreeAdapter.isFrameNodeId(candidate) && PackTreeAdapter.frameIdOf(candidate) === frameId)
      .map((candidate) => PackTreeAdapter.layerIdOf(candidate))
      .filter((layerId): layerId is string => layerId !== null);

    show({ kind: "layers", frameId, layerIds }, position, origin);
  }, [deps, show]);

  const openBackgroundMenu = useCallback((event: ReactMouseEvent): void => {
    if (!(event.target instanceof Element) || event.target.closest('[role="treeitem"],[role="menu"]') !== null) {
      return;
    }

    event.preventDefault();
    show({ kind: "background" }, { x: event.clientX, y: event.clientY }, null);
  }, [show]);

  const closeMenu = useCallback((restoreFocus = true): void => {
    restoreFocusRef.current = restoreFocus;
    setMenu(null);
  }, []);

  const handleCloseAutoFocus = useCallback((event: Event): void => {
    const origin = originRef.current;
    event.preventDefault();

    if (restoreFocusRef.current && origin !== null && origin.isConnected) {
      origin.focus();
    }
  }, []);

  return {
    menu,
    menuOriginRef: originRef,
    openContextMenu,
    openBackgroundMenu,
    closeMenu,
    handleCloseAutoFocus,
  };
}
