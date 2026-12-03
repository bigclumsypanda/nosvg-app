import { createContext, useContext } from "react";

import type { WelcomeTourContextValue } from "./Interfaces/WelcomeTourContextValue";

export const WelcomeTourContext = createContext<WelcomeTourContextValue | null>(null);

export function useWelcomeTour(): WelcomeTourContextValue | null
{
  return useContext(WelcomeTourContext);
}
