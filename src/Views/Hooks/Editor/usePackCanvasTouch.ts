import { type PointerEvent as ReactPointerEvent, useCallback, useRef } from "react";

import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { CanvasPointerCapture } from "../../Models/Editor/Workspace/Canvas/CanvasPointerCapture";
import { CanvasTouchNavigator } from "../../Models/Editor/Workspace/Canvas/CanvasTouchNavigator";

type CanvasPointerEvent = ReactPointerEvent<HTMLCanvasElement>;

export type PackCanvasTouchDeps = {
  readonly zoomAt: (anchor: Point, factor: number) => void;
  readonly panBy: (delta: Point) => void;
  readonly origin: () => Point;
  readonly cancelOtherGestures: () => void;
  readonly singleFingerPans: () => boolean;
  readonly onTap: (fingers: number) => void;
};

export function usePackCanvasTouch(deps: PackCanvasTouchDeps)
{
  const depsRef = useRef(deps);
  depsRef.current = deps;
  const navigatorRef = useRef(new CanvasTouchNavigator());
  const consumingRef = useRef(false);

  const handlePointerDown = useCallback((event: CanvasPointerEvent): boolean => {
    if (event.pointerType !== "touch") {
      return false;
    }

    const navigator = navigatorRef.current;
    const startsNavigation = navigator.down(event.pointerId, { x: event.clientX, y: event.clientY }, event.timeStamp);

    if (startsNavigation) {
      depsRef.current.cancelOtherGestures();
      consumingRef.current = true;
    }

    if (!navigator.navigating && depsRef.current.singleFingerPans()) {
      consumingRef.current = true;
    }

    if (!consumingRef.current) {
      return false;
    }

    CanvasPointerCapture.capture(event);
    event.preventDefault();

    return true;
  }, []);

  const handlePointerMove = useCallback((event: CanvasPointerEvent): boolean => {
    const navigator = navigatorRef.current;

    if (event.pointerType !== "touch" || !navigator.tracks(event.pointerId)) {
      return false;
    }

    const step = navigator.move(event.pointerId, { x: event.clientX, y: event.clientY });

    if (!consumingRef.current || step === null) {
      return false;
    }

    const { panBy, zoomAt, origin } = depsRef.current;
    const offset = origin();

    if (step.pan.x !== 0 || step.pan.y !== 0) {
      panBy(step.pan);
    }

    if (step.zoom !== 1) {
      zoomAt({ x: step.anchor.x - offset.x, y: step.anchor.y - offset.y }, step.zoom);
    }

    return true;
  }, []);

  const handlePointerUp = useCallback((event: CanvasPointerEvent): boolean => {
    const navigator = navigatorRef.current;

    if (event.pointerType !== "touch" || !navigator.tracks(event.pointerId)) {
      return false;
    }

    const consumed = consumingRef.current;
    const fingers = navigator.up(event.pointerId, event.timeStamp);

    if (fingers > 0) {
      depsRef.current.onTap(fingers);
    }

    if (navigator.idle) {
      consumingRef.current = false;
    }

    return consumed;
  }, []);

  return { handlePointerDown, handlePointerMove, handlePointerUp, handlePointerCancel: handlePointerUp };
}
