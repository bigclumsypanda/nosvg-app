import type { SubtreeExtractionPolicy } from "../Types/SubtreeExtractionPolicy";

export interface SubtreeExtractionOptions
{
  readonly layerIds: readonly string[];
  readonly policy?: SubtreeExtractionPolicy;
  readonly padding?: number;
  readonly maxBytes?: number;
}
