import { createContext, useContext } from "react";

import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";

export const AppInfoContext = createContext<AppMetadata | null>(null);

export function useAppInfo(): AppMetadata
{
  const info = useContext(AppInfoContext);

  if (info === null) {
    throw new Error("useAppInfo must be used inside a ready StartupGate");
  }

  return info;
}
