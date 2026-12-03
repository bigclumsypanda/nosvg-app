import type { ExperimentalFeature } from "../Interfaces/ExperimentalFeature";
import type { ExperimentalFeaturesPreference } from "../Interfaces/ExperimentalFeaturesPreference";
import type { ExperimentalFeatureId } from "../Types/ExperimentalFeatureId";

export const EXPERIMENTAL_FEATURES: readonly ExperimentalFeature[] = [
  {
    id: "assistedVectorization",
    labelKey: "project:agentTools.features.assistedVectorization.label",
    descriptionKey: "project:agentTools.features.assistedVectorization.description",
    defaultEnabled: false,
  },
];

export const EXPERIMENTAL_FEATURE_IDS: ReadonlySet<ExperimentalFeatureId> = new Set(EXPERIMENTAL_FEATURES.map((feature) => feature.id));

export const DEFAULT_EXPERIMENTAL_FEATURES_PREFERENCE: ExperimentalFeaturesPreference = {};
