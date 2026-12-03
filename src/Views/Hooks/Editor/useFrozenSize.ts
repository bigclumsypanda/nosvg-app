import { type CSSProperties, type RefObject, useLayoutEffect, useRef } from "react";

export function useFrozenSize(elementRef: RefObject<HTMLElement | null>, frozen: boolean): CSSProperties | undefined
{
  const sizeRef = useRef<{ readonly width: number; readonly height: number } | null>(null);
  const frozenRef = useRef(frozen);
  frozenRef.current = frozen;

  useLayoutEffect(() => {
    const element = elementRef.current;

    if (element === null || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;

      if (box !== undefined && !frozenRef.current && box.width > 0 && box.height > 0) {
        sizeRef.current = { width: box.width, height: box.height };
      }
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [elementRef]);

  const size = sizeRef.current;

  if (!frozen || size === null) {
    return undefined;
  }

  return { width: size.width, height: size.height, flex: "none" };
}
