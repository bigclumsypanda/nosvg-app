import { type RefObject, useEffect, useRef } from "react";

import { CanvasWheelNavigator } from "../../Models/Editor/Workspace/Canvas/CanvasWheelNavigator";
import type { CanvasWheelTarget } from "../../Models/Editor/Workspace/Canvas/Interfaces/CanvasWheelTarget";

type WebKitGestureEvent = Event & { readonly scale: number; readonly clientX: number; readonly clientY: number };

// Native non-passive listeners: React's onWheel is passive and cannot stop the webview zooming the page on pinch.
export function usePackCanvasWheel(viewportRef: RefObject<HTMLDivElement | null>, target: CanvasWheelTarget): void
{
  const targetRef = useRef(target);
  targetRef.current = target;

  useEffect(() => {
    const element = viewportRef.current;

    if (element === null) {
      return;
    }

    const navigator = new CanvasWheelNavigator({
      zoomAt: (anchor, factor) => targetRef.current.zoomAt(anchor, factor),
      panBy: (delta) => targetRef.current.panBy(delta),
      zoomsOnPlainWheel: () => targetRef.current.zoomsOnPlainWheel(),
      origin: () => targetRef.current.origin(),
    });

    const onWheel = (event: WheelEvent): void => {
      if (navigator.wheel(event)) {
        event.preventDefault();
      }
    };

    const onGestureStart = (event: Event): void => {
      event.preventDefault();
      navigator.gestureStart();
    };

    const onGestureChange = (event: Event): void => {
      const gesture = event as WebKitGestureEvent;

      event.preventDefault();
      navigator.gestureChange(gesture.scale, { x: gesture.clientX, y: gesture.clientY });
    };

    const onGestureEnd = (event: Event): void => {
      event.preventDefault();
      navigator.gestureEnd();
    };

    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("gesturestart", onGestureStart);
    element.addEventListener("gesturechange", onGestureChange);
    element.addEventListener("gestureend", onGestureEnd);

    return () => {
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("gesturestart", onGestureStart);
      element.removeEventListener("gesturechange", onGestureChange);
      element.removeEventListener("gestureend", onGestureEnd);
      navigator.dispose();
    };
  }, [viewportRef]);
}
