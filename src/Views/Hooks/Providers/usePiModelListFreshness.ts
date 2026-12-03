import { useEffect } from "react";

import { PI_MODEL_LIST_CHECK_MS } from "@/Application/Providers/Pi/Config/PiModelListFreshness";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";

export function usePiModelListFreshness(registry: PiProviderRegistry): void
{
  useEffect(() => {
    const check = (): void => {
      void registry.refreshStale().catch((error: unknown) => {
        console.warn("[nodaw] model list refresh failed", error);
      });
    };

    check();

    const timer = setInterval(check, PI_MODEL_LIST_CHECK_MS);

    return () => {
      clearInterval(timer);
    };
  }, [registry]);
}
