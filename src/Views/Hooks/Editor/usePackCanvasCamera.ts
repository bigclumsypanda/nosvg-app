import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { DEFAULT_CAMERA } from "@/Domain/Geometry/Config/CameraDefaults";
import type { CameraState } from "@/Domain/Geometry/Interfaces/CameraState";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

import { AGENT_FOLLOW_CONFIG } from "../../Models/Editor/AgentFollow/Config/AgentFollowConfig";
import { DrawingCameraBounds } from "../../Models/Editor/Drawing/Models/DrawingCameraBounds";
import { CameraRig } from "../../Models/Editor/Preview/CameraRig";
import { CAMERA_ANIMATION_DURATION_MS, CAMERA_INITIAL_FOCUS_SETTLE_MS, CAMERA_ZOOM_STEP_DURATION_MS } from "../../Models/Editor/Preview/Config/CameraAnimationConfig";
import { PreviewCamera } from "../../Models/Editor/Preview/PreviewCamera";
import type { CameraViewportSize } from "../../Models/Editor/Preview/Types/CameraViewportSize";

export type PackCanvasCameraDeps = {
  readonly viewportSize: CameraViewportSize;
  readonly orderedFrames: readonly Frame[];
  readonly projectId: ProjectId;
  readonly activeFrameId: FrameId | null;
  readonly confineTo?: FrameRect | null;
  readonly onCameraChange?: () => void;
};

export function usePackCanvasCamera(deps: PackCanvasCameraDeps)
{
  const { viewportSize, orderedFrames, projectId, activeFrameId } = deps;
  const confineTo = deps.confineTo ?? null;
  const [camera, setCameraState] = useState<CameraState>({ zoom: 1, pan: { x: 0, y: 0 } });
  const cameraRef = useRef(camera);
  const flightCancelRef = useRef<(() => void) | null>(null);
  const initialFitKeyRef = useRef<ProjectId | null>(null);
  const userMovedAtRef = useRef(Number.NEGATIVE_INFINITY);
  const confineRef = useRef<FrameRect | null>(confineTo);
  confineRef.current = confineTo;
  const viewportRef = useRef(viewportSize);
  viewportRef.current = viewportSize;
  const restoreRef = useRef<CameraState | null>(null);
  const confineFlightUntilRef = useRef(0);
  const confineKey = confineTo === null ? null : `${confineTo.x}:${confineTo.y}:${confineTo.width}:${confineTo.height}`;

  const onCameraChangeRef = useRef(deps.onCameraChange);
  onCameraChangeRef.current = deps.onCameraChange;
  const publishFrameRef = useRef(0);

  useEffect(() => () => cancelAnimationFrame(publishFrameRef.current), []);

  const applyCamera = useCallback((next: CameraState): void => {
    cameraRef.current = next;
    onCameraChangeRef.current?.();

    if (publishFrameRef.current !== 0) {
      return;
    }

    publishFrameRef.current = requestAnimationFrame(() => {
      publishFrameRef.current = 0;
      setCameraState(cameraRef.current);
    });
  }, []);

  const setCamera = useCallback((next: CameraState | ((current: CameraState) => CameraState)): void => {
    const proposed = typeof next === "function" ? next(cameraRef.current) : next;
    const rect = confineRef.current;
    applyCamera(rect === null ? proposed : DrawingCameraBounds.clamp(proposed, { viewport: viewportRef.current, rect }));
  }, [applyCamera]);

  const cancelFlight = useCallback((): void => {
    flightCancelRef.current?.();
    flightCancelRef.current = null;
  }, []);

  useEffect(() => cancelFlight, [cancelFlight]);

  const flyTo = useCallback((target: CameraState, durationMs: number): void => {
    cancelFlight();

    flightCancelRef.current = CameraRig.animate({
      from: cameraRef.current,
      to: target,
      durationMs,
      onFrame: applyCamera,
      onDone: () => {
        flightCancelRef.current = null;
      },
    });
  }, [applyCamera, cancelFlight]);

  const flyToRects = useCallback((rects: readonly FrameRect[]): void => {
    const target = CameraRig.fitCamera(viewportSize, rects);

    if (target !== null) {
      flyTo(target, CAMERA_ANIMATION_DURATION_MS);
    }
  }, [flyTo, viewportSize]);

  const follow = useCallback((rects: readonly FrameRect[], durationMs: number): number => {
    const now = performance.now();
    const target = CameraRig.fitCamera(viewportSize, rects);

    if (target === null || PreviewCamera.isNear(cameraRef.current, target, { viewport: viewportSize, tolerance: AGENT_FOLLOW_CONFIG.settleTolerance })) {
      return now;
    }

    flyTo(target, durationMs);

    return now + durationMs;
  }, [flyTo, viewportSize]);

  const fitPack = useCallback((): void => {
    const rect = confineRef.current;
    flyToRects(rect === null ? orderedFrames.map((frame) => frame.rect) : [rect]);
  }, [flyToRects, orderedFrames]);

  const focusFrame = useCallback((frameId: FrameId): void => {
    const frame = orderedFrames.find((candidate) => candidate.id === frameId);

    if (frame !== undefined) {
      flyToRects([frame.rect]);
    }
  }, [flyToRects, orderedFrames]);

  const zoomCenter = useCallback((factor: number): void => {
    userMovedAtRef.current = performance.now();
    const anchor = { x: viewportSize.width / 2, y: viewportSize.height / 2 };
    flyTo(PreviewCamera.zoomAtPoint({ camera: cameraRef.current, anchor, factor }), CAMERA_ZOOM_STEP_DURATION_MS);
  }, [flyTo, viewportSize]);

  const zoomAt = useCallback((anchor: Point, factor: number): void => {
    userMovedAtRef.current = performance.now();
    cancelFlight();
    setCamera((current) => PreviewCamera.zoomAtPoint({ camera: current, anchor, factor }));
  }, [cancelFlight, setCamera]);

  const panBy = useCallback((delta: Point): void => {
    userMovedAtRef.current = performance.now();
    cancelFlight();
    setCamera((current) => PreviewCamera.panBy(current, delta));
  }, [cancelFlight, setCamera]);

  const panTo = useCallback((pan: Point): void => {
    userMovedAtRef.current = performance.now();
    cancelFlight();
    setCamera((current) => ({ ...current, pan }));
  }, [cancelFlight, setCamera]);

  useEffect(() => {
    if (initialFitKeyRef.current === projectId) {
      return;
    }

    const isViewportReady = viewportSize.width > 0 && viewportSize.height > 0;

    if (!isViewportReady || orderedFrames.length === 0) {
      return;
    }

    const settle = setTimeout(() => {
      if (initialFitKeyRef.current === projectId) {
        return;
      }

      initialFitKeyRef.current = projectId;

      const untouched = cameraRef.current.zoom === DEFAULT_CAMERA.zoom
        && cameraRef.current.pan.x === DEFAULT_CAMERA.pan.x
        && cameraRef.current.pan.y === DEFAULT_CAMERA.pan.y;

      if (!untouched) {
        return;
      }

      const active = activeFrameId !== null ? orderedFrames.find((frame) => frame.id === activeFrameId) : undefined;

      if (active === undefined) {
        fitPack();
      } else {
        focusFrame(active.id);
      }
    }, CAMERA_INITIAL_FOCUS_SETTLE_MS);

    return () => clearTimeout(settle);
  }, [activeFrameId, fitPack, focusFrame, orderedFrames, projectId, viewportSize]);

  const flyToRectsRef = useRef(flyToRects);
  flyToRectsRef.current = flyToRects;
  const flyToRef = useRef(flyTo);
  flyToRef.current = flyTo;

  useEffect(() => {
    if (confineKey === null) {
      const restore = restoreRef.current;
      restoreRef.current = null;

      if (restore !== null) {
        flyToRef.current(restore, CAMERA_ANIMATION_DURATION_MS);
      }

      return;
    }

    const rect = confineRef.current;

    if (rect === null) {
      return;
    }

    if (restoreRef.current === null) {
      restoreRef.current = cameraRef.current;
    }

    confineFlightUntilRef.current = performance.now() + CAMERA_ANIMATION_DURATION_MS;
    flyToRectsRef.current([rect]);
  }, [confineKey]);

  useEffect(() => {
    const isViewportReady = viewportSize.width > 0 && viewportSize.height > 0;
    const rect = confineRef.current;

    if (confineKey === null || rect === null || !isViewportReady) {
      return;
    }

    if (performance.now() < confineFlightUntilRef.current) {
      flyToRectsRef.current([rect]);

      return;
    }

    setCamera((current) => current);
  }, [confineKey, setCamera, viewportSize]);

  return useMemo(() => ({
    camera,
    cameraRef,
    cancelFlight,
    fitPack,
    focusFrame,
    focusRects: flyToRects,
    follow,
    userMovedAt: userMovedAtRef,
    zoomCenter,
    zoomAt,
    panBy,
    panTo,
  }), [camera, cancelFlight, fitPack, flyToRects, focusFrame, follow, panBy, panTo, zoomAt, zoomCenter]);
}
