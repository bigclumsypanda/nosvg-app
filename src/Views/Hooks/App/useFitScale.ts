import { type RefObject, useLayoutEffect, useState } from "react";

export function useFitScale(box: RefObject<HTMLElement | null>, content: RefObject<HTMLElement | null>, max: number): number
{
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const outer = box.current;
    const inner = content.current;

    if (outer === null || inner === null) {
      return;
    }

    const measure = (): void => {
      if (inner.offsetWidth === 0 || inner.offsetHeight === 0) {
        return;
      }

      setScale(Math.min(max, outer.clientWidth / inner.offsetWidth, outer.clientHeight / inner.offsetHeight));
    };

    const observer = new ResizeObserver(measure);

    observer.observe(outer);
    observer.observe(inner);
    measure();

    return () => observer.disconnect();
  }, [box, content, max]);

  return scale;
}
