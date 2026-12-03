import type { ExperimentalFeatureId } from "../Types/ExperimentalFeatureId";

export type ExperimentalFeaturesPreference = Readonly<Partial<Record<ExperimentalFeatureId, boolean>>>;
