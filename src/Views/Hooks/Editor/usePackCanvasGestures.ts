import { useCallback, useMemo, useRef } from "react";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { FrameLayoutService } from "@/Application/Projects/ProjectFiles/Models/FrameLayoutService";
import type { FrameResizeEdge } from "@/Application/Projects/ProjectFiles/Types/FrameResizeEdge";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import type { Pack } from "@/Domain/Project/Interfaces/Pack";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";

import { CanvasGestureModifiers } from "../../Models/Editor/Workspace/Canvas/CanvasGestureModifiers";
import { FrameGestureMath } from "../../Models/Editor/Workspace/Canvas/FrameGestureMath";
import type { CanvasPointerSample } from "../../Models/Editor/Workspace/Canvas/Interfaces/CanvasPointerSample";
import type { FrameGestureState } from "../../Models/Editor/Workspace/Canvas/Interfaces/FrameGestureState";
import type { SnapGuide } from "../../Models/Editor/Workspace/Canvas/Interfaces/SnapGuide";

export type PackCanvasGestureDeps = {
  readonly activePack: Pack | null;
  readonly orderedFrames: readonly Frame[];
  readonly projectFiles: OpenProjectFileService;
  readonly requestRender: () => void;
};

export function usePackCanvasGestures(deps: PackCanvasGestureDeps)
{
  const gestureRef = useRef<FrameGestureState | null>(null);
  const previewRef = useRef<Readonly<Record<string, FrameRect>> | null>(null);
  const guidesRef = useRef<readonly SnapGuide[]>([]);
  const depsRef = useRef(deps);
  depsRef.current = deps;
  const lockedRef = useRef(false);

  lockedRef.current = useEditLock().locked;

  const clearPreview = useCallback((): void => {
    previewRef.current = null;
    guidesRef.current = [];
    depsRef.current.requestRender();
  }, []);

  const begin = useCallback((input: { readonly frameId: FrameId; readonly edge: FrameResizeEdge | null; readonly sample: CanvasPointerSample }): boolean => {
    const { activePack, orderedFrames } = depsRef.current;
    const frame = orderedFrames.find((candidate) => candidate.id === input.frameId);

    if (lockedRef.current || gestureRef.current !== null || activePack === null || frame === undefined) {
      return false;
    }

    gestureRef.current = {
      frameId: input.frameId,
      pointerId: input.sample.pointerId,
      entries: orderedFrames.map((candidate) => ({ id: candidate.id, rect: candidate.rect })),
      frameOrder: [...activePack.frameOrder],
      startRect: { ...frame.rect },
      startClient: { x: input.sample.clientX, y: input.sample.clientY },
      edge: input.edge,
      lastProposed: null,
    };

    return true;
  }, []);

  const update = useCallback((sample: CanvasPointerSample, zoom: number): void => {
    const gesture = gestureRef.current;

    if (gesture === null || gesture.pointerId !== sample.pointerId) {
      return;
    }

    const screenTravel = { dx: sample.clientX - gesture.startClient.x, dy: sample.clientY - gesture.startClient.y };

    if (gesture.lastProposed === null && CanvasGestureModifiers.withinDragThreshold(screenTravel)) {
      return;
    }

    const safeZoom = zoom > 0 ? zoom : 1;
    const travel = { dx: screenTravel.dx / safeZoom, dy: screenTravel.dy / safeZoom };
    const others = gesture.entries.filter((entry) => entry.id !== gesture.frameId);
    const snap = FrameGestureMath.propose(gesture, { travel, others, sample, zoom: safeZoom });

    gesture.lastProposed = snap.rect;
    previewRef.current = FrameGestureMath.previewLayout(gesture, snap.rect);
    guidesRef.current = snap.guides;
    depsRef.current.requestRender();
  }, []);

  const commitGesture = useCallback((gesture: FrameGestureState): void => {
    const coordinator = depsRef.current.projectFiles.coordinator();
    const proposed = gesture.lastProposed;

    if (coordinator === null || proposed === null) {
      return;
    }

    try {
      if (gesture.edge === null) {
        FrameLayoutService.moveFrame(coordinator, gesture.frameId, proposed.x, proposed.y);
      } else {
        FrameLayoutService.resizeFrame(coordinator, gesture.frameId, proposed, gesture.edge);
      }
    } catch (error) {
      console.warn("[nosvg] frame gesture rejected", error);
    }
  }, []);

  const end = useCallback((pointerId: number, shouldCommit: boolean): void => {
    const gesture = gestureRef.current;

    if (gesture === null || gesture.pointerId !== pointerId) {
      return;
    }

    gestureRef.current = null;

    if (!shouldCommit || gesture.lastProposed === null) {
      clearPreview();

      return;
    }

    commitGesture(gesture);
    clearPreview();
  }, [clearPreview, commitGesture]);

  const cancel = useCallback((): void => {
    if (gestureRef.current === null) {
      return;
    }

    gestureRef.current = null;
    clearPreview();
  }, [clearPreview]);

  const nudge = useCallback((frameId: FrameId, delta: { readonly dx: number; readonly dy: number }): void => {
    const coordinator = depsRef.current.projectFiles.coordinator();
    const frame = depsRef.current.orderedFrames.find((candidate) => candidate.id === frameId);

    if (lockedRef.current || coordinator === null || frame === undefined || gestureRef.current !== null) {
      return;
    }

    try {
      FrameLayoutService.moveFrame(coordinator, frameId, frame.rect.x + delta.dx, frame.rect.y + delta.dy);
    } catch (error) {
      console.warn("[nosvg] frame nudge rejected", error);
    }
  }, []);

  return useMemo(() => ({
    hasGesture: (): boolean => gestureRef.current !== null,
    activeRect: (): FrameRect | null => gestureRef.current?.lastProposed ?? null,
    begin,
    update,
    end,
    cancel,
    nudge,
    previewedRect: (frameId: string, committed: FrameRect): FrameRect => previewRef.current?.[frameId] ?? committed,
    snapGuides: (): readonly SnapGuide[] => guidesRef.current,
  }), [begin, cancel, end, nudge, update]);
}
