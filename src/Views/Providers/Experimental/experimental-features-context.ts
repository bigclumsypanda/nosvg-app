import { createContext, useCallback, useContext, useSyncExternalStore } from "react";

import { DEFAULT_EXPERIMENTAL_FEATURES_PREFERENCE } from "@/Application/Preferences/Config/ExperimentalFeatures";
import type { ExperimentalFeaturesPreference } from "@/Application/Preferences/Interfaces/ExperimentalFeaturesPreference";
import type { ExperimentalFeatureStore } from "@/Application/Preferences/Models/ExperimentalFeatureStore";

export const ExperimentalFeaturesContext = createContext<ExperimentalFeatureStore | null>(null);

export function useExperimentalFeatures(): ExperimentalFeatureStore | null
{
  return useContext(ExperimentalFeaturesContext);
}

export function useExperimentalFeaturesSnapshot(): ExperimentalFeaturesPreference
{
  const store = useContext(ExperimentalFeaturesContext);

  const subscribe = useCallback((listener: () => void) => store?.subscribe(listener) ?? (() => undefined), [store]);
  const read = useCallback(() => store?.get() ?? DEFAULT_EXPERIMENTAL_FEATURES_PREFERENCE, [store]);

  return useSyncExternalStore(subscribe, read);
}
