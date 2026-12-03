import { useEffect, useState } from "react";

export function useSecondsUntil(at: number | null): number | null
{
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (at === null) {
      return undefined;
    }

    setNow(Date.now());

    const timer = setInterval(() => setNow(Date.now()), 1_000);

    return () => clearInterval(timer);
  }, [at]);

  return at === null ? null : Math.max(0, Math.ceil((at - now) / 1_000));
}
