import { type KeyboardEvent as ReactKeyboardEvent, type RefObject, useCallback, useEffect, useRef } from "react";

import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { ShortcutKey } from "@/Views/Translations";

import { CanvasKeyTargets } from "../../Models/Editor/Workspace/Canvas/CanvasKeyTargets";
import { CANVAS_LAYER_CONFIG } from "../../Models/Editor/Workspace/Canvas/Config/CanvasLayerConfig";
import { CANVAS_KEYBOARD_CONFIG } from "../../Models/Editor/Workspace/Config/CanvasKeyboardConfig";
import type { CanvasTool } from "../../Models/Editor/Workspace/Interfaces/CanvasTool";
import type { usePackCanvasGestures } from "./usePackCanvasGestures";
import type { usePackCanvasLayerGestures } from "./usePackCanvasLayerGestures";

export type PackCanvasKeyboardDeps = {
  readonly drawing: boolean;
  readonly activeFrameId: FrameId | null;
  readonly selectedLayerIds: readonly string[];
  readonly frames: ReturnType<typeof usePackCanvasGestures>;
  readonly layers: ReturnType<typeof usePackCanvasLayerGestures>;
  readonly spaceHeldRef: RefObject<boolean>;
  readonly onToolChange: (tool: CanvasTool) => void;
  readonly onToggleRulers: () => void;
  readonly onZoomToSelection: () => void;
  readonly onSelectLayers: (ids: readonly string[]) => void;
  readonly onSpaceChange: (held: boolean) => void;
};

export function usePackCanvasKeyboard(deps: PackCanvasKeyboardDeps)
{
  const depsRef = useRef(deps);
  depsRef.current = deps;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const { drawing, frames, layers, spaceHeldRef, onToolChange, onToggleRulers, onZoomToSelection, onSpaceChange } = depsRef.current;
      const hasGesture = frames.hasGesture() || layers.hasGesture();

      if (event.ctrlKey || event.metaKey || event.altKey || CanvasKeyTargets.isTyping(event.target)) {
        return;
      }

      if (event.key === "Escape" && hasGesture) {
        frames.cancel();
        layers.cancel();
        event.preventDefault();

        return;
      }

      if (event.code === "Space" && !event.repeat && CanvasKeyTargets.isCanvas(event.target)) {
        spaceHeldRef.current = true;
        onSpaceChange(true);
        event.preventDefault();

        return;
      }

      if (event.repeat) {
        return;
      }

      const letter = ShortcutKey.of(event);

      if (event.shiftKey && event.code === CANVAS_KEYBOARD_CONFIG.zoomToSelectionCode) {
        onZoomToSelection();
        event.preventDefault();

        return;
      }

      if (event.shiftKey && letter === CANVAS_KEYBOARD_CONFIG.rulersKey) {
        onToggleRulers();
        event.preventDefault();

        return;
      }

      const tool = CANVAS_KEYBOARD_CONFIG.toolKeys[letter];

      if (tool !== undefined && !hasGesture && !drawing) {
        onToolChange(tool);
      }
    };

    const onKeyUp = (event: KeyboardEvent): void => {
      const { spaceHeldRef, onSpaceChange } = depsRef.current;

      if (event.code === "Space" && spaceHeldRef.current) {
        spaceHeldRef.current = false;
        onSpaceChange(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const nudgeSelection = useCallback((delta: { readonly dx: number; readonly dy: number }): void => {
    const { activeFrameId, selectedLayerIds, frames, layers } = depsRef.current;

    if (selectedLayerIds.length > 0) {
      layers.nudge(delta);

      return;
    }

    if (activeFrameId !== null) {
      frames.nudge(activeFrameId, delta);
    }
  }, []);

  const handleSelectionKey = useCallback((key: string): boolean => {
    const { activeFrameId, selectedLayerIds, layers, onSelectLayers } = depsRef.current;
    const boxes = activeFrameId === null ? [] : layers.boxesFor(activeFrameId);
    const first = boxes.find((box) => box.id === selectedLayerIds[0]);

    if (first === undefined) {
      return false;
    }

    switch (key) {
      case "Delete":
      case "Backspace":
        if (layers.deleteSelection()) {
          onSelectLayers([]);
        }

        return true;

      case "Enter": {
        const children = boxes.filter((box) => box.parentId === first.id).map((box) => box.id);

        if (children.length > 0) {
          onSelectLayers(children);
        }

        return true;
      }

      case "Escape":
        onSelectLayers(first.parentId === null ? [] : [first.parentId]);

        return true;

      default:
        return false;
    }
  }, []);

  const handleCanvasKeyDown = useCallback((event: ReactKeyboardEvent<HTMLElement>): void => {
    const nudge = CANVAS_KEYBOARD_CONFIG.nudgeKeys[event.key];
    const { frames, layers } = depsRef.current;

    if (event.ctrlKey || event.metaKey || event.altKey || frames.hasGesture() || layers.hasGesture()) {
      return;
    }

    if (nudge !== undefined) {
      const step = event.shiftKey ? CANVAS_LAYER_CONFIG.nudgeLargeStep : CANVAS_LAYER_CONFIG.nudgeStep;
      nudgeSelection({ dx: nudge.x * step, dy: nudge.y * step });
      event.preventDefault();

      return;
    }

    if (handleSelectionKey(event.key)) {
      event.preventDefault();
    }
  }, [handleSelectionKey, nudgeSelection]);

  return { handleCanvasKeyDown };
}
