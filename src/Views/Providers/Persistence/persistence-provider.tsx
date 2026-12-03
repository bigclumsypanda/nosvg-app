import { useEffect, useMemo, useState } from "react";

import type { PersistenceState } from "@/Application/Persistence/Interfaces/PersistenceState";

import { type PersistenceContextValue } from "./Interfaces/PersistenceContextValue";
import { type PersistenceProviderProps } from "./Interfaces/PersistenceProviderProps";
import { PersistenceContext } from "./persistence-context";

export function PersistenceProvider({ persistence, children }: PersistenceProviderProps)
{
  const [state, setState] = useState<PersistenceState>(() => persistence.state);

  useEffect(() => {
    let disposed = false;

    void persistence.init().then((nextState) => {
      if (!disposed) {
        setState(nextState);
      }
    });

    const close = (): void => {
      void persistence.close();
    };

    window.addEventListener("pagehide", close);

    return () => {
      disposed = true;
      window.removeEventListener("pagehide", close);
    };
  }, [persistence]);

  const value = useMemo<PersistenceContextValue>(() => ({ persistence, state }), [persistence, state]);

  return <PersistenceContext.Provider value={value}>{children}</PersistenceContext.Provider>;
}
