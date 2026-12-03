import { useEffect } from "react";

import { ExperimentalFeaturesContext } from "./experimental-features-context";
import type { ExperimentalFeaturesProviderProps } from "./Interfaces/ExperimentalFeaturesProviderProps";

export function ExperimentalFeaturesProvider({ store, children }: ExperimentalFeaturesProviderProps)
{
  useEffect(() => {
    void store.load().catch((error: unknown) => {
      console.warn("[nosvg] failed to load experimental features", error);
    });
  }, [store]);

  return <ExperimentalFeaturesContext.Provider value={store}>{children}</ExperimentalFeaturesContext.Provider>;
}
