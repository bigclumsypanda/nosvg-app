import { createContext, useCallback, useContext, useSyncExternalStore } from "react";

import type { AppUpdateSnapshot } from "@/Application/Updates/Interfaces/AppUpdateSnapshot";
import type { AppUpdateService } from "@/Application/Updates/Models/AppUpdateService";

export const AppUpdatesContext = createContext<AppUpdateService | null>(null);

export function useAppUpdates(): AppUpdateService | null
{
  return useContext(AppUpdatesContext);
}

export function useAppUpdateSnapshot(): AppUpdateSnapshot | null
{
  const service = useContext(AppUpdatesContext);

  const subscribe = useCallback((listener: () => void) => service?.subscribe(listener) ?? (() => undefined), [service]);
  const read = useCallback(() => service?.getSnapshot() ?? null, [service]);

  return useSyncExternalStore(subscribe, read);
}
