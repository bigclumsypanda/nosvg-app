import { useCallback, useSyncExternalStore } from "react";

import { EditLockContext } from "./edit-lock-context";
import type { EditLockProviderProps } from "./Interfaces/EditLockProviderProps";

export function EditLockProvider({ lock, children }: EditLockProviderProps)
{
  const state = useSyncExternalStore(useCallback((listener) => lock.subscribe(listener), [lock]), () => lock.state());

  return <EditLockContext.Provider value={state}>{children}</EditLockContext.Provider>;
}
