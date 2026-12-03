import { useCallback, useMemo, useSyncExternalStore } from "react";

import type { PiAuthPort } from "@/Application/Providers/Pi/Interfaces/PiAuthPort";
import type { PiAuthMethodId } from "@/Application/Providers/Pi/Types/PiAuthMethodId";
import type { PiAuthOutcome } from "@/Application/Providers/Pi/Types/PiAuthOutcome";
import type { PiAuthSessionSnapshot } from "@/Views/Models/Providers/Interfaces/PiAuthSessionSnapshot";
import { PiAuthSession } from "@/Views/Models/Providers/PiAuthSession";

export function usePiAuthSession(authPort: PiAuthPort): {
  readonly snapshot: PiAuthSessionSnapshot;
  readonly start: (providerId: string, method: PiAuthMethodId, answer?: string) => Promise<PiAuthOutcome>;
  readonly submit: (value: string) => void;
  readonly cancel: () => void;
  readonly reset: () => void;
}
{
  const session = useMemo(() => new PiAuthSession(authPort), [authPort]);
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);

  const start = useCallback((providerId: string, method: PiAuthMethodId, answer?: string): Promise<PiAuthOutcome> => session.start(providerId, method, answer), [session]);
  const submit = useCallback((value: string): void => session.submit(value), [session]);
  const cancel = useCallback((): void => session.cancel(), [session]);
  const reset = useCallback((): void => session.reset(), [session]);

  return { snapshot, start, submit, cancel, reset };
}
