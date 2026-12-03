import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";

import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export function useCanvasScreenAnchor(elementRef: RefObject<HTMLElement | null>, trigger: unknown, input: { readonly durationMs: number; readonly panBy: (delta: Point) => void }): void
{
  const { durationMs } = input;
  const panByRef = useRef(input.panBy);
  panByRef.current = input.panBy;
  const anchoredUntilRef = useRef(0);

  useEffect(() => {
    const element = elementRef.current;

    if (element === null || typeof ResizeObserver === "undefined") {
      return;
    }

    let last: DOMRect | null = null;

    const observer = new ResizeObserver(() => {
      const current = element.getBoundingClientRect();
      const anchoring = last !== null && performance.now() < anchoredUntilRef.current;

      if (anchoring && last !== null && (last.left !== current.left || last.top !== current.top)) {
        panByRef.current({ x: last.left - current.left, y: last.top - current.top });
      }

      last = current;
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [elementRef]);

  useLayoutEffect(() => {
    anchoredUntilRef.current = performance.now() + durationMs;
  }, [durationMs, trigger]);
}
