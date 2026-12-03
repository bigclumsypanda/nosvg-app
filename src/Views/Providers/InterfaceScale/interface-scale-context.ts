import { createContext, useContext } from "react";

import { type InterfaceScaleContextValue } from "./Interfaces/InterfaceScaleContextValue";

export const InterfaceScaleContext = createContext<InterfaceScaleContextValue | null>(null);

export function useInterfaceScale(): InterfaceScaleContextValue
{
  const context = useContext(InterfaceScaleContext);

  if (context === null) {
    throw new Error("useInterfaceScale must be used inside InterfaceScaleProvider");
  }

  return context;
}
