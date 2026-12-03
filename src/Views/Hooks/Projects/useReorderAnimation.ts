import { type RefObject, useLayoutEffect, useRef } from "react";

import { SORTING_LAYER_REORDER_ANIMATION } from "../../Models/Projects/Config/SortingLayerListAnimation";

export function useReorderAnimation(listRef: RefObject<HTMLElement | null>, order: string): void
{
  const positions = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const list = listRef.current;

    if (list === null) {
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, number>();

    for (const child of Array.from(list.children)) {
      if (!(child instanceof HTMLElement) || child.dataset["reorderKey"] === undefined) {
        continue;
      }

      const key = child.dataset["reorderKey"];
      const top = child.getBoundingClientRect().top;
      const previous = positions.current.get(key);

      next.set(key, top);

      if (reduced || previous === undefined || previous === top || typeof child.animate !== "function") {
        continue;
      }

      child.animate([{ transform: `translateY(${previous - top}px)` }, { transform: "translateY(0)" }], {
        duration: SORTING_LAYER_REORDER_ANIMATION.durationMs,
        easing: SORTING_LAYER_REORDER_ANIMATION.easing,
      });
    }

    positions.current = next;
  }, [listRef, order]);
}
