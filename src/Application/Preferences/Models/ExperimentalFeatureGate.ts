import { EXPERIMENTAL_FEATURES } from "../Config/ExperimentalFeatures";
import type { ExperimentalFeaturesPreference } from "../Interfaces/ExperimentalFeaturesPreference";
import type { ExperimentalFeatureId } from "../Types/ExperimentalFeatureId";

export class ExperimentalFeatureGate
{
  private readonly snapshot: () => ExperimentalFeaturesPreference;

  constructor(snapshot: () => ExperimentalFeaturesPreference)
  {
    this.snapshot = snapshot;
  }

  static defaults(): ExperimentalFeatureGate
  {
    return new ExperimentalFeatureGate(() => ({}));
  }

  isEnabled(id: ExperimentalFeatureId): boolean
  {
    const feature = EXPERIMENTAL_FEATURES.find((candidate) => candidate.id === id);

    return this.snapshot()[id] ?? feature?.defaultEnabled ?? false;
  }
}
