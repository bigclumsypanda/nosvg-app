import { useCallback, useEffect, useState } from "react";

import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";

export function usePiProviders(registry: PiProviderRegistry): {
  readonly providers: readonly PiProviderSummary[];
  readonly loading: boolean;
  readonly error: string | null;
  readonly reload: () => void;
}
{
  const [providers, setProviders] = useState<readonly PiProviderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const reload = useCallback((): void => {
    setVersion((current) => current + 1);
  }, []);

  useEffect(() => {
    let disposed = false;

    const load = (): void => {
      setLoading(true);

      void registry.listProviders()
        .then((list) => {
          if (disposed) {
            return;
          }

          setProviders(list);
          setError(null);
          setLoading(false);
        })
        .catch((reason: unknown) => {
          if (disposed) {
            return;
          }

          setError(reason instanceof Error ? reason.message : String(reason));
          setLoading(false);
        });
    };

    load();
    const unsubscribe = registry.subscribe(load);

    return () => {
      disposed = true;
      unsubscribe();
    };
  }, [registry, version]);

  return { providers, loading, error, reload };
}
