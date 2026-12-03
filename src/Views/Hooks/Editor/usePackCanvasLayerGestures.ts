import { useCallback, useMemo, useRef } from "react";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { FrameLayerCommands } from "@/Application/Projects/ProjectFiles/Models/FrameLayerCommands";
import type { FrameResizeEdge } from "@/Application/Projects/ProjectFiles/Types/FrameResizeEdge";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";

import { CanvasGestureModifiers } from "../../Models/Editor/Workspace/Canvas/CanvasGestureModifiers";
import { CANVAS_LAYER_CONFIG } from "../../Models/Editor/Workspace/Canvas/Config/CanvasLayerConfig";
import { FrameGestureMath } from "../../Models/Editor/Workspace/Canvas/FrameGestureMath";
import { FrameLayerGeometry } from "../../Models/Editor/Workspace/Canvas/FrameLayerGeometry";
import { FrameLocalSpace } from "../../Models/Editor/Workspace/Canvas/FrameLocalSpace";
import type { CanvasOutlines } from "../../Models/Editor/Workspace/Canvas/Interfaces/CanvasOutlines";
import type { CanvasPointerSample } from "../../Models/Editor/Workspace/Canvas/Interfaces/CanvasPointerSample";
import type { CanvasRotation } from "../../Models/Editor/Workspace/Canvas/Interfaces/CanvasRotation";
import type { FrameLayerBox } from "../../Models/Editor/Workspace/Canvas/Interfaces/FrameLayerBox";
import type { LayerContourPart } from "../../Models/Editor/Workspace/Canvas/Interfaces/LayerContourPart";
import type { LayerDragOverlay } from "../../Models/Editor/Workspace/Canvas/Interfaces/LayerDragOverlay";
import type { LayerGestureState } from "../../Models/Editor/Workspace/Canvas/Interfaces/LayerGestureState";
import type { SnapGuide } from "../../Models/Editor/Workspace/Canvas/Interfaces/SnapGuide";
import { LayerContourHitTest } from "../../Models/Editor/Workspace/Canvas/LayerContourHitTest";
import { LayerGestureRotation } from "../../Models/Editor/Workspace/Canvas/LayerGestureRotation";
import { LayerHitTest } from "../../Models/Editor/Workspace/Canvas/LayerHitTest";
import { LayerOutlinePath } from "../../Models/Editor/Workspace/Canvas/LayerOutlinePath";
import { LayerRasterVariants } from "../../Models/Editor/Workspace/Canvas/LayerRasterVariants";
import { LayerRotationMath } from "../../Models/Editor/Workspace/Canvas/LayerRotationMath";

export type PackCanvasLayerGestureDeps = {
  readonly projectFiles: OpenProjectFileService;
  readonly orderedFrames: readonly Frame[];
  readonly activeFrameId: FrameId | null;
  readonly selectedLayerIds: readonly string[];
  readonly liveFrameId: FrameId | null;
  readonly requestRender: () => void;
};

type CachedBoxes = {
  readonly content: Frame["content"];
  readonly sortingLayers: readonly SortingLayer[];
  readonly boxes: readonly FrameLayerBox[];
};

type CachedOutline = {
  readonly artwork: string;
  readonly path: readonly LayerContourPart[] | null;
};

export function usePackCanvasLayerGestures(deps: PackCanvasLayerGestureDeps)
{
  const depsRef = useRef(deps);
  depsRef.current = deps;
  const lockedRef = useRef(false);

  lockedRef.current = useEditLock().locked;
  const cacheRef = useRef(new Map<string, CachedBoxes>());
  const outlineCacheRef = useRef(new Map<string, CachedOutline>());
  const pickContourCacheRef = useRef(new Map<string, CachedOutline>());
  const gestureRef = useRef<LayerGestureState | null>(null);
  const guidesRef = useRef<readonly SnapGuide[]>([]);
  const hoverRef = useRef<{ readonly frameId: string; readonly layerId: string } | null>(null);

  const frameOf = useCallback((frameId: string): Frame | undefined => depsRef.current.orderedFrames.find((frame) => frame.id === frameId), []);

  const boxesFor = useCallback((frameId: string): readonly FrameLayerBox[] => {
    const frame = frameOf(frameId);
    const coordinator = depsRef.current.projectFiles.coordinator();

    if (frame === undefined || coordinator === null) {
      return [];
    }

    const cached = cacheRef.current.get(frameId);
    const sortingLayers = coordinator.state.sortingLayers;

    if (cached !== undefined && cached.content === frame.content && cached.sortingLayers === sortingLayers) {
      return cached.boxes;
    }

    let boxes: readonly FrameLayerBox[] = [];

    try {
      boxes = FrameLayerGeometry.measureFrame(coordinator.adapterFor(frame.id).engine, frame, sortingLayers);
    } catch {
    }

    cacheRef.current.set(frameId, { content: frame.content, sortingLayers, boxes });

    return boxes;
  }, [frameOf]);

  const outlineFor = useCallback((frameId: string, layerId: string): readonly LayerContourPart[] | null => {
    const frame = frameOf(frameId);
    const coordinator = depsRef.current.projectFiles.coordinator();

    if (frame === undefined || coordinator === null) {
      return null;
    }

    const key = `${frameId}/${layerId}`;
    const cached = outlineCacheRef.current.get(key);

    if (cached !== undefined && cached.artwork === frame.content.artwork) {
      return cached.path;
    }

    let path: readonly LayerContourPart[] | null = null;

    try {
      path = LayerOutlinePath.build({ artwork: coordinator.adapterFor(frame.id).engine.treeState().artwork, space: FrameLocalSpace.of(frame), layerId });
    } catch {
    }

    outlineCacheRef.current.set(key, { artwork: frame.content.artwork, path });

    return path;
  }, [frameOf]);

  const outlines = useCallback((): CanvasOutlines => {
    const { activeFrameId, selectedLayerIds } = depsRef.current;
    const hovered = hoverRef.current;
    const hover = hovered === null || gestureRef.current !== null ? null : outlineFor(hovered.frameId, hovered.layerId);
    const selection = activeFrameId === null ? null : mergeOutlines(selectedLayerIds.map((layerId) => outlineFor(activeFrameId, layerId)));

    return { hover: hovered !== null && hovered.frameId === activeFrameId && selectedLayerIds.includes(hovered.layerId) ? null : hover, selection };
  }, [outlineFor]);

  const selectionBounds = useCallback((): FrameRect | null => {
    const gesture = gestureRef.current;

    if (gesture !== null) {
      return gesture.lastRect ?? gesture.startBounds;
    }

    const { activeFrameId, selectedLayerIds } = depsRef.current;

    return activeFrameId === null ? null : LayerHitTest.unionBounds(boxesFor(activeFrameId), selectedLayerIds);
  }, [boxesFor]);

  const contourOf = useCallback((frameId: string, box: FrameLayerBox): readonly LayerContourPart[] | null => {
    const frame = frameOf(frameId);
    const coordinator = depsRef.current.projectFiles.coordinator();

    if (frame === undefined || coordinator === null) {
      return null;
    }

    const key = `${frameId}/${box.paintPaths.map((path) => path.join(".")).join("|")}`;
    const cached = pickContourCacheRef.current.get(key);

    if (cached !== undefined && cached.artwork === frame.content.artwork) {
      return cached.path;
    }

    let path: readonly LayerContourPart[] | null = null;

    try {
      const artwork = coordinator.adapterFor(frame.id).engine.treeState().artwork;
      const parts = box.paintPaths.flatMap((paintPath) => LayerOutlinePath.buildAt({ artwork, space: FrameLocalSpace.of(frame), path: paintPath }) ?? []);
      path = parts.length === 0 ? null : parts;
    } catch {
    }

    pickContourCacheRef.current.set(key, { artwork: frame.content.artwork, path });

    return path;
  }, [frameOf]);

  const pick = useCallback((frameId: string, point: Point, drillInto: boolean): FrameLayerBox | null => {
    const boxes = boxesFor(frameId);
    const { activeFrameId, selectedLayerIds } = depsRef.current;
    const scope = frameId === activeFrameId ? LayerHitTest.scopeOf(boxes, selectedLayerIds) : null;
    const covers = (box: FrameLayerBox): boolean => LayerContourHitTest.covers(contourOf(frameId, box), point);
    const hit = LayerHitTest.layerAt(boxes, point, scope, covers);

    if (!drillInto || hit === null || !hit.isGroup) {
      return hit;
    }

    return LayerHitTest.layerAt(boxes, point, hit.id, covers) ?? hit;
  }, [boxesFor, contourOf]);

  const begin = useCallback(
    (input: { readonly frameId: string; readonly layerIds: readonly string[]; readonly edge: FrameResizeEdge | null; readonly sample: CanvasPointerSample; readonly rotateFrom?: Point }): boolean => {
      const frame = frameOf(input.frameId);
      const boxes = boxesFor(input.frameId);
      const selected = boxes.filter((box) => input.layerIds.includes(box.id));
      const startBounds = LayerHitTest.unionBounds(boxes, input.layerIds);
      const isMovable = selected.length === input.layerIds.length && selected.every((box) => !box.locked && box.visible);

      if (lockedRef.current || gestureRef.current !== null || frame === undefined || startBounds === null || !isMovable) {
        return false;
      }

      const space = FrameLocalSpace.of(frame);
      const scope = LayerHitTest.scopeOf(boxes, input.layerIds);

      gestureRef.current = {
        frameId: input.frameId,
        layerIds: input.layerIds,
        pointerId: input.sample.pointerId,
        startClient: { x: input.sample.clientX, y: input.sample.clientY },
        startBounds,
        edge: input.edge,
        space,
        others: [{ rect: frame.rect }, ...boxes.filter((box) => box.parentId === scope && box.visible && !input.layerIds.includes(box.id)).map((box) => ({ rect: box.bounds }))],
        variants: LayerRasterVariants.build({ content: frame.content, paths: selected.map((box) => box.path), sortingLayers: depsRef.current.projectFiles.coordinator()?.state.sortingLayers ?? [] }),
        lastRect: null,
        rotation: input.rotateFrom === undefined ? null : LayerGestureRotation.start(startBounds, input.rotateFrom, ownCenterOf(frame, selected)),
      };

      hoverRef.current = null;

      return true;
    },
    [boxesFor, frameOf],
  );

  const update = useCallback((sample: CanvasPointerSample, zoom: number, point: Point | null = null): void => {
    const gesture = gestureRef.current;

    if (gesture === null || gesture.pointerId !== sample.pointerId) {
      return;
    }

    const screenTravel = { dx: sample.clientX - gesture.startClient.x, dy: sample.clientY - gesture.startClient.y };
    const started = gesture.lastRect !== null || gesture.rotation?.degrees != null;

    if (!started && CanvasGestureModifiers.withinDragThreshold(screenTravel)) {
      return;
    }

    if (gesture.rotation !== null) {
      if (point !== null) {
        LayerGestureRotation.turnTo(gesture.rotation, point, sample.shiftKey);
        depsRef.current.requestRender();
      }

      return;
    }

    const safeZoom = zoom > 0 ? zoom : 1;
    const travel = { dx: screenTravel.dx / safeZoom, dy: screenTravel.dy / safeZoom };
    const step = { travel, others: gesture.others, sample, zoom: safeZoom };
    let snap = FrameGestureMath.move(gesture.startBounds, step);

    if (gesture.edge !== null) {
      snap = FrameGestureMath.resizeRect({ startRect: gesture.startBounds, edge: gesture.edge, minSize: CANVAS_LAYER_CONFIG.minLayerSize }, step);
    }

    gesture.lastRect = snap.rect;
    guidesRef.current = snap.guides;
    depsRef.current.requestRender();
  }, []);

  const finish = useCallback((): void => {
    gestureRef.current = null;
    guidesRef.current = [];
    depsRef.current.requestRender();
  }, []);

  const commitRotation = useCallback((gesture: LayerGestureState, degrees: number, pivot: Point): void => {
    const coordinator = depsRef.current.projectFiles.coordinator();

    if (coordinator === null) {
      return;
    }

    try {
      FrameLayerCommands.transform(coordinator, {
        frameId: gesture.frameId as FrameId,
        layerIds: gesture.layerIds,
        delta: { rotation: degrees, pivot: FrameLocalSpace.toLocalPoint(gesture.space, pivot) },
        bridgeCommit: gesture.frameId !== depsRef.current.liveFrameId,
      });
    } catch (error) {
      console.warn("[nosvg] layer rotation rejected", error);
    }
  }, []);

  const commitGesture = useCallback((gesture: LayerGestureState, lastRect: FrameRect): void => {
    const coordinator = depsRef.current.projectFiles.coordinator();

    if (coordinator === null) {
      return;
    }

    const start = gesture.startBounds;
    const pivot = FrameLocalSpace.toLocalPoint(gesture.space, { x: start.x, y: start.y });
    const translation = FrameLocalSpace.toLocalDelta(gesture.space, { x: lastRect.x - start.x, y: lastRect.y - start.y });
    const scale = gesture.edge === null ? undefined : { x: CanvasGestureModifiers.ratio(lastRect.width, start.width), y: CanvasGestureModifiers.ratio(lastRect.height, start.height) };

    try {
      FrameLayerCommands.transform(coordinator, {
        frameId: gesture.frameId as FrameId,
        layerIds: gesture.layerIds,
        delta: { translation, pivot, ...(scale === undefined ? {} : { scale }) },
        bridgeCommit: gesture.frameId !== depsRef.current.liveFrameId,
      });
    } catch (error) {
      console.warn("[nosvg] layer gesture rejected", error);
    }
  }, []);

  const end = useCallback((pointerId: number, shouldCommit: boolean): void => {
    const gesture = gestureRef.current;

    if (gesture === null || gesture.pointerId !== pointerId) {
      return;
    }

    const lastRect = gesture.lastRect;
    const hasChanged = lastRect !== null && !CanvasGestureModifiers.sameRect(lastRect, gesture.startBounds);
    const turned = gesture.rotation?.degrees ?? 0;

    if (shouldCommit && hasChanged) {
      commitGesture(gesture, lastRect);
    }

    if (shouldCommit && gesture.rotation !== null && turned !== 0) {
      commitRotation(gesture, turned, gesture.rotation.pivot);
    }

    finish();
  }, [commitGesture, commitRotation, finish]);

  const cancel = useCallback((): void => {
    if (gestureRef.current !== null) {
      finish();
    }
  }, [finish]);

  const overlay = useCallback((): LayerDragOverlay | null => {
    const gesture = gestureRef.current;
    const degrees = gesture?.rotation?.degrees ?? null;

    if (gesture?.rotation != null && degrees !== null) {
      return { frameId: gesture.frameId, without: gesture.variants.without, only: gesture.variants.only, matrix: LayerRotationMath.matrixAround(gesture.rotation.pivot, degrees) };
    }

    if (gesture === null || gesture.lastRect === null) {
      return null;
    }

    const start = gesture.startBounds;
    const scaleX = CanvasGestureModifiers.ratio(gesture.lastRect.width, start.width);
    const scaleY = CanvasGestureModifiers.ratio(gesture.lastRect.height, start.height);

    return {
      frameId: gesture.frameId,
      without: gesture.variants.without,
      only: gesture.variants.only,
      matrix: { a: scaleX, b: 0, c: 0, d: scaleY, e: gesture.lastRect.x - start.x * scaleX, f: gesture.lastRect.y - start.y * scaleY },
    };
  }, []);

  const hover = useCallback((next: { readonly frameId: string; readonly layerId: string } | null): boolean => {
    const current = hoverRef.current;
    const isSame = current?.frameId === next?.frameId && current?.layerId === next?.layerId;
    hoverRef.current = next;

    return !isSame;
  }, []);

  const hoverBounds = useCallback((): FrameRect | null => {
    const current = hoverRef.current;
    const { activeFrameId, selectedLayerIds } = depsRef.current;

    if (current === null || gestureRef.current !== null) {
      return null;
    }

    const isSelected = current.frameId === activeFrameId && selectedLayerIds.includes(current.layerId);

    return isSelected ? null : boxesFor(current.frameId).find((box) => box.id === current.layerId)?.bounds ?? null;
  }, [boxesFor]);

  const nudge = useCallback((delta: { readonly dx: number; readonly dy: number }): boolean => {
    const { activeFrameId, selectedLayerIds, projectFiles, liveFrameId } = depsRef.current;
    const coordinator = projectFiles.coordinator();
    const frame = activeFrameId === null ? undefined : frameOf(activeFrameId);

    if (lockedRef.current || coordinator === null || frame === undefined || selectedLayerIds.length === 0 || gestureRef.current !== null) {
      return false;
    }

    const translation = FrameLocalSpace.toLocalDelta(FrameLocalSpace.of(frame), { x: delta.dx, y: delta.dy });

    try {
      return FrameLayerCommands.transform(coordinator, { frameId: frame.id, layerIds: selectedLayerIds, delta: { translation }, bridgeCommit: frame.id !== liveFrameId });
    } catch (error) {
      console.warn("[nosvg] layer nudge rejected", error);

      return false;
    }
  }, [frameOf]);

  const deleteSelection = useCallback((): boolean => {
    const { activeFrameId, selectedLayerIds, projectFiles, liveFrameId } = depsRef.current;
    const coordinator = projectFiles.coordinator();

    if (lockedRef.current || coordinator === null || activeFrameId === null || selectedLayerIds.length === 0 || gestureRef.current !== null) {
      return false;
    }

    try {
      FrameLayerCommands.delete(coordinator, { frameId: activeFrameId, layerIds: selectedLayerIds, bridgeCommit: activeFrameId !== liveFrameId });

      return true;
    } catch (error) {
      console.warn("[nosvg] layer delete rejected", error);

      return false;
    }
  }, []);

  const rotation = useCallback((): CanvasRotation | null => {
    const turn = gestureRef.current?.rotation ?? null;

    return turn === null || turn.degrees === null ? null : { pivot: turn.pivot, degrees: turn.degrees };
  }, []);

  return useMemo(() => ({
    hasGesture: (): boolean => gestureRef.current !== null,
    rotation,
    gestureFrameId: (): string | null => gestureRef.current?.frameId ?? null,
    boxesFor,
    selectionBounds,
    pick,
    begin,
    update,
    end,
    cancel,
    overlay,
    hover,
    hoverBounds,
    outlines,
    nudge,
    deleteSelection,
    snapGuides: (): readonly SnapGuide[] => guidesRef.current,
  }), [begin, boxesFor, cancel, deleteSelection, end, hover, hoverBounds, nudge, outlines, overlay, pick, rotation, selectionBounds, update]);
}

function ownCenterOf(frame: Frame, selected: readonly FrameLayerBox[]): Point | null
{
  const only = selected.length === 1 ? selected[0] : undefined;

  if (only === undefined) {
    return null;
  }

  try {
    const local = BoundsMeasure.ownCenter(SvgTreeParser.parse(frame.content.artwork), only.path);

    return local === null ? null : FrameLocalSpace.toWorldPoint(FrameLocalSpace.of(frame), local);
  } catch {
    return null;
  }
}

function mergeOutlines(silhouettes: readonly (readonly LayerContourPart[] | null)[]): readonly LayerContourPart[] | null
{
  const parts = silhouettes.flatMap((silhouette) => silhouette ?? []);

  return parts.length > 0 ? parts : null;
}
