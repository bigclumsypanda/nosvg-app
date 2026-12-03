import { useEffect, useState } from "react";

export function useLayoutTransition(value: unknown, durationMs: number): boolean
{
  const [settled, setSettled] = useState(value);
  const animating = !Object.is(settled, value);

  useEffect(() => {
    if (!animating) {
      return;
    }

    const timer = window.setTimeout(() => setSettled(value), durationMs);

    return () => window.clearTimeout(timer);
  }, [animating, durationMs, value]);

  return animating;
}
