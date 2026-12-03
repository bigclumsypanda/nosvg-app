import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useRef, useState } from "react";

import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import { CanvasClickCounter } from "../../Models/Editor/Workspace/Canvas/CanvasClickCounter";
import { CanvasGestureModifiers } from "../../Models/Editor/Workspace/Canvas/CanvasGestureModifiers";
import { CanvasPointerCapture } from "../../Models/Editor/Workspace/Canvas/CanvasPointerCapture";
import { CanvasPointerReach } from "../../Models/Editor/Workspace/Canvas/CanvasPointerReach";
import { CANVAS_LAYER_CONFIG } from "../../Models/Editor/Workspace/Canvas/Config/CanvasLayerConfig";
import type { CanvasLabelHit } from "../../Models/Editor/Workspace/Canvas/Interfaces/CanvasLabelHit";
import { PackCanvasHitTest } from "../../Models/Editor/Workspace/Canvas/PackCanvasHitTest";
import type { CanvasTool } from "../../Models/Editor/Workspace/Interfaces/CanvasTool";
import type { usePackCanvasCamera } from "./usePackCanvasCamera";
import type { usePackCanvasGestures } from "./usePackCanvasGestures";
import type { usePackCanvasLayerGestures } from "./usePackCanvasLayerGestures";

type CanvasPointerEvent = ReactPointerEvent<HTMLCanvasElement>;

export type PackCanvasPointerDeps = {
  readonly tool: CanvasTool;
  readonly activeFrameId: FrameId | null;
  readonly selectedLayerIds: readonly string[];
  readonly camera: ReturnType<typeof usePackCanvasCamera>;
  readonly frames: ReturnType<typeof usePackCanvasGestures>;
  readonly layers: ReturnType<typeof usePackCanvasLayerGestures>;
  readonly hitFrames: () => readonly { readonly id: string; readonly rect: FrameRect }[];
  readonly labelsRef: RefObject<readonly CanvasLabelHit[]>;
  readonly spaceHeldRef: RefObject<boolean>;
  readonly toWorld: (clientX: number, clientY: number) => Point | null;
  readonly requestRender: () => void;
  readonly onSelectFrame: (frameId: FrameId) => void;
  readonly onSelectLayers: (ids: readonly string[]) => void;
  readonly onEmptyClick: () => void;
};

export function usePackCanvasPointer(deps: PackCanvasPointerDeps)
{
  const depsRef = useRef(deps);
  depsRef.current = deps;
  const panRef = useRef<{ readonly startX: number; readonly startY: number; readonly pan: Point; readonly clickCandidate: boolean } | null>(null);
  const clicksRef = useRef(new CanvasClickCounter());
  const activePointerRef = useRef<number | null>(null);
  const [panning, setPanning] = useState(false);

  const selectFrameOnly = useCallback((frameId: FrameId): void => {
    const current = depsRef.current;
    current.onSelectFrame(frameId);
    current.onSelectLayers([]);
  }, []);

  const tryBeginResize = useCallback((event: CanvasPointerEvent, point: Point): boolean => {
    const { tool, activeFrameId, selectedLayerIds, camera, frames, layers, hitFrames } = depsRef.current;

    if (tool !== "scale" || activeFrameId === null) {
      return false;
    }

    const radius = (CANVAS_LAYER_CONFIG.handleHitRadiusPx * CanvasPointerReach.scale(event.pointerType)) / Math.max(camera.cameraRef.current.zoom, 0.001);
    const layerRect = layers.selectionBounds();

    if (layerRect !== null) {
      const edge = PackCanvasHitTest.handleAt(layerRect, point, radius);

      return edge !== null && layers.begin({ frameId: activeFrameId, layerIds: selectedLayerIds, edge, sample: event });
    }

    const activeRect = hitFrames().find((frame) => frame.id === activeFrameId)?.rect ?? null;
    const edge = activeRect === null ? null : PackCanvasHitTest.handleAt(activeRect, point, radius);

    return edge !== null && frames.begin({ frameId: activeFrameId, edge, sample: event });
  }, []);

  const tryPressLayer = useCallback((event: CanvasPointerEvent, input: { readonly frameId: FrameId; readonly point: Point }): boolean => {
    const { tool, activeFrameId, selectedLayerIds, layers, onSelectFrame, onSelectLayers } = depsRef.current;
    const isDoubleClick = clicksRef.current.register(event) >= 2;
    const box = layers.pick(input.frameId, input.point, isDoubleClick);

    if (box === null) {
      return false;
    }

    const current = input.frameId === activeFrameId ? selectedLayerIds : [];
    let ids: readonly string[] = [box.id];

    if (event.shiftKey) {
      ids = current.includes(box.id) ? current.filter((id) => id !== box.id) : [...current, box.id];
    } else if (current.includes(box.id) && !isDoubleClick) {
      ids = current;
    }

    if (input.frameId !== activeFrameId) {
      onSelectFrame(input.frameId);
    }

    onSelectLayers(ids);

    if (!event.shiftKey && tool === "move") {
      layers.begin({ frameId: input.frameId, layerIds: ids, edge: null, sample: event });
    }

    if (!event.shiftKey && tool === "rotate") {
      layers.begin({ frameId: input.frameId, layerIds: ids, edge: null, sample: event, rotateFrom: input.point });
    }

    return true;
  }, []);

  const tryRotateSelection = useCallback((event: CanvasPointerEvent, input: { readonly frameId: FrameId; readonly point: Point }): boolean => {
    const { tool, activeFrameId, selectedLayerIds, layers } = depsRef.current;

    if (tool !== "rotate" || event.shiftKey || input.frameId !== activeFrameId || selectedLayerIds.length === 0) {
      return false;
    }

    const hit = layers.pick(input.frameId, input.point, false);

    if (hit !== null && !selectedLayerIds.includes(hit.id)) {
      return false;
    }

    return layers.begin({ frameId: input.frameId, layerIds: selectedLayerIds, edge: null, sample: event, rotateFrom: input.point });
  }, []);

  const startPan = useCallback((event: CanvasPointerEvent): void => {
    const { camera } = depsRef.current;
    camera.cancelFlight();
    panRef.current = { startX: event.clientX, startY: event.clientY, pan: camera.cameraRef.current.pan, clickCandidate: event.button === 0 };
    setPanning(true);
  }, []);

  const routePress = useCallback((event: CanvasPointerEvent, point: Point): boolean => {
    const { tool, activeFrameId, frames, camera, hitFrames, labelsRef, onSelectFrame, onEmptyClick } = depsRef.current;

    if (tryBeginResize(event, point)) {
      return true;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const label = PackCanvasHitTest.labelAt(labelsRef.current, { x: event.clientX - bounds.left, y: event.clientY - bounds.top });
    const frameId = (label?.frameId ?? PackCanvasHitTest.frameAt(hitFrames(), activeFrameId, point)) as FrameId | null;

    if (frameId === null) {
      if (!event.ctrlKey && !event.metaKey) {
        onEmptyClick();
      }

      return false;
    }

    if (event.ctrlKey || event.metaKey) {
      onSelectFrame(frameId);
      camera.focusFrame(frameId);

      return false;
    }

    if (label === null && tryRotateSelection(event, { frameId, point })) {
      return true;
    }

    if (label === null && tool !== "hand" && tryPressLayer(event, { frameId, point })) {
      return true;
    }

    selectFrameOnly(frameId);

    return tool === "move" && frames.begin({ frameId, edge: null, sample: event });
  }, [selectFrameOnly, tryBeginResize, tryPressLayer, tryRotateSelection]);

  const handlePointerDown = useCallback((event: CanvasPointerEvent): void => {
    if (event.defaultPrevented) {
      return;
    }

    const current = depsRef.current;
    activePointerRef.current = event.pointerId;
    const wantsPan = event.button === 1 || (event.button === 0 && (current.tool === "hand" || current.spaceHeldRef.current));
    event.currentTarget.parentElement?.focus({ preventScroll: true });

    if (wantsPan) {
      startPan(event);
      CanvasPointerCapture.capture(event);
      event.preventDefault();

      return;
    }

    const point = event.button === 0 ? current.toWorld(event.clientX, event.clientY) : null;

    if (point === null) {
      return;
    }

    if (routePress(event, point)) {
      CanvasPointerCapture.capture(event);
      event.preventDefault();
    }
  }, [routePress, startPan]);

  const cursorFor = useCallback((input: { readonly point: Point; readonly radius: number; readonly frameId: string | null; readonly overLayer: boolean }): string => {
    const { tool, activeFrameId, layers, hitFrames } = depsRef.current;

    if (tool === "scale") {
      const activeRect = hitFrames().find((frame) => frame.id === activeFrameId)?.rect ?? null;
      const handleRect = layers.selectionBounds() ?? activeRect;
      const edge = handleRect === null ? null : PackCanvasHitTest.handleAt(handleRect, input.point, input.radius);

      return edge === null ? "" : PackCanvasHitTest.edgeCursor(edge);
    }

    if (tool === "hand" || depsRef.current.spaceHeldRef.current) {
      return "grab";
    }

    if (tool === "rotate") {
      return input.frameId !== null || input.overLayer ? "crosshair" : "";
    }

    if (tool !== "move") {
      return "";
    }

    return input.frameId !== null || input.overLayer ? "move" : "";
  }, []);

  const updateHover = useCallback((event: CanvasPointerEvent): void => {
    const { tool, activeFrameId, layers, hitFrames, toWorld, requestRender, camera } = depsRef.current;
    const point = toWorld(event.clientX, event.clientY);

    if (point === null) {
      return;
    }

    const frameId = PackCanvasHitTest.frameAt(hitFrames(), activeFrameId, point);
    const box = tool !== "hand" && frameId !== null ? layers.pick(frameId, point, false) : null;

    if (layers.hover(box === null || frameId === null ? null : { frameId, layerId: box.id })) {
      requestRender();
    }

    const radius = CANVAS_LAYER_CONFIG.handleHitRadiusPx / Math.max(camera.cameraRef.current.zoom, 0.001);
    const cursor = cursorFor({ point, radius, frameId, overLayer: box !== null });

    if (event.currentTarget.style.cursor !== cursor) {
      event.currentTarget.style.cursor = cursor;
    }
  }, [cursorFor]);

  const finishPointer = useCallback((event: CanvasPointerEvent, shouldCommit: boolean): void => {
    const pan = panRef.current;

    if (panRef.current !== null) {
      panRef.current = null;
      setPanning(false);
    }

    if (shouldCommit && pan !== null && pan.clickCandidate) {
      const point = depsRef.current.toWorld(event.clientX, event.clientY);

      if (point !== null) {
        routePress(event, point);
      }
    }

    const { frames, layers } = depsRef.current;
    frames.end(event.pointerId, shouldCommit);
    layers.end(event.pointerId, shouldCommit);
  }, [routePress]);

  const handlePointerMove = useCallback((event: CanvasPointerEvent): void => {
    const { camera, frames, layers } = depsRef.current;
    const pan = panRef.current;
    const gestureActive = pan !== null || frames.hasGesture() || layers.hasGesture();

    if (gestureActive && event.buttons === 0) {
      finishPointer(event, true);

      return;
    }

    if (pan !== null) {
      const travel = { dx: event.clientX - pan.startX, dy: event.clientY - pan.startY };

      if (pan.clickCandidate && CanvasGestureModifiers.withinDragThreshold(travel)) {
        return;
      }

      panRef.current = { ...pan, clickCandidate: false };
      camera.panTo({ x: pan.pan.x + travel.dx, y: pan.pan.y + travel.dy });

      return;
    }

    const zoom = camera.cameraRef.current.zoom;
    frames.update(event, zoom);
    layers.update(event, zoom, depsRef.current.toWorld(event.clientX, event.clientY));

    if (!frames.hasGesture() && !layers.hasGesture()) {
      updateHover(event);
    }
  }, [finishPointer, updateHover]);

  const handlePointerLeave = useCallback((): void => {
    const { layers, requestRender } = depsRef.current;

    if (layers.hover(null)) {
      requestRender();
    }
  }, []);

  const cancelGesture = useCallback((): void => {
    const pointerId = activePointerRef.current;
    panRef.current = null;
    setPanning(false);

    if (pointerId !== null) {
      depsRef.current.frames.end(pointerId, false);
      depsRef.current.layers.end(pointerId, false);
    }
  }, []);

  return {
    panning,
    cancelGesture,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp: (event: CanvasPointerEvent) => finishPointer(event, true),
    handlePointerCancel: (event: CanvasPointerEvent) => finishPointer(event, false),
    handlePointerLeave,
  };
}
