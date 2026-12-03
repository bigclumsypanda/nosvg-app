import type { ExperimentalFeatureId } from "../Types/ExperimentalFeatureId";

export interface ExperimentalFeature
{
  readonly id: ExperimentalFeatureId;
  readonly labelKey: string;
  readonly descriptionKey: string;
  readonly defaultEnabled: false;
}
