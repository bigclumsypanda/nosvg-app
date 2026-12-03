import type { ReactNode } from "react";

import type { ExperimentalFeatureStore } from "@/Application/Preferences/Models/ExperimentalFeatureStore";

export interface ExperimentalFeaturesProviderProps
{
  readonly store: ExperimentalFeatureStore;
  readonly children: ReactNode;
}
