import { createContext, useContext } from "react";

import { type PersistenceContextValue } from "./Interfaces/PersistenceContextValue";

export const PersistenceContext = createContext<PersistenceContextValue | null>(null);

export function usePersistence(): PersistenceContextValue
{
  const context = useContext(PersistenceContext);

  if (context === null) {
    throw new Error("usePersistence must be used inside PersistenceProvider");
  }

  return context;
}
