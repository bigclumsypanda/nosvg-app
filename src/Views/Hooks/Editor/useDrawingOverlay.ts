import { useCallback, useRef } from "react";

import { EditBounds } from "@/Domain/Editing/Models/EditBounds";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { DrawingGesturePaint } from "../../Models/Editor/Drawing/Interfaces/DrawingGesturePaint";
import type { DrawingModeController } from "../../Models/Editor/Drawing/Interfaces/DrawingModeController";
import type { DrawingOverlay } from "../../Models/Editor/Drawing/Interfaces/DrawingOverlay";
import { DrawingLayerMarkup } from "../../Models/Editor/Drawing/Models/DrawingLayerMarkup";
import { DrawingNodeTargets } from "../../Models/Editor/Drawing/Models/DrawingNodeTargets";
import type { FrameSpace } from "../../Models/Editor/Workspace/Canvas/Interfaces/FrameSpace";

type MarkupCache = { readonly root: SvgElement; readonly artwork: string; readonly markup: string | null };

type SplitCache = { readonly root: SvgElement; readonly keys: string; readonly split: DrawingOverlay["split"] };

export type DrawingOverlayInput = {
  readonly drawing: DrawingModeController;
  readonly frame: Frame | null;
  readonly space: FrameSpace | null;
  readonly sortingLayers: readonly SortingLayer[];
  readonly previewedRect: (frameId: string, rect: FrameRect) => FrameRect;
  readonly gesturePaint: () => DrawingGesturePaint;
  readonly cursor: () => DrawingOverlay["cursor"];
};

export function useDrawingOverlay(input: DrawingOverlayInput): () => DrawingOverlay | null
{
  const inputRef = useRef(input);
  inputRef.current = input;
  const markupRef = useRef<MarkupCache | null>(null);
  const splitRef = useRef<SplitCache | null>(null);

  return useCallback((): DrawingOverlay | null => {
    const { drawing, frame, space, sortingLayers, previewedRect, gesturePaint, cursor } = inputRef.current;
    const session = drawing.session;
    const target = drawing.target;

    if (!drawing.active || session === null || target === null || frame === null || space === null) {
      return null;
    }

    const root = session.root;
    const markupInput = { content: frame.content, layerId: target.layerId, root, sortingLayers };
    const cachedMarkup = markupRef.current;

    if (cachedMarkup === null || cachedMarkup.root !== root || cachedMarkup.artwork !== frame.content.artwork) {
      markupRef.current = { root, artwork: frame.content.artwork, markup: DrawingLayerMarkup.layerOnly(markupInput) };
    }

    const gesture = gesturePaint();
    const dragKeys = gesture.drag?.keys.join(",") ?? null;
    const cachedSplit = splitRef.current;

    if (dragKeys !== null && gesture.drag !== undefined && (cachedSplit === null || cachedSplit.root !== root || cachedSplit.keys !== dragKeys)) {
      splitRef.current = { root, keys: dragKeys, split: DrawingLayerMarkup.split({ ...markupInput, movingKeys: gesture.drag.keys }) };
    }

    const selectionBounds = drawing.tool === "select" ? EditBounds.union(root, drawing.selection, session.base) : null;
    const nodeTarget = drawing.tool === "node" ? DrawingNodeTargets.of(session, drawing.selection) : null;

    return {
      frameId: frame.id,
      rect: previewedRect(frame.id, space.rect),
      space,
      layerMarkup: markupRef.current?.markup ?? null,
      split: dragKeys === null ? null : splitRef.current?.split ?? null,
      gesture,
      selection: selectionBounds === null ? null : { bounds: selectionBounds, handles: true },
      nodes: nodeTarget === null ? null : { target: nodeTarget, selected: drawing.nodeSelection },
      cursor: cursor(),
    };
  }, []);
}
