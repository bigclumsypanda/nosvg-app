import { useState, useSyncExternalStore } from "react";

import { FullViewStore } from "@/Views/Models/Editor/Layout/Models/FullViewStore";

export function useFullViewActive(store: FullViewStore | undefined): boolean
{
  const [idle] = useState(() => new FullViewStore());
  const source = store ?? idle;

  return useSyncExternalStore(source.subscribe, source.isActive);
}
