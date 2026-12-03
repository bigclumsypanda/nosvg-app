import type { SemanticSubtreeSource } from "./SemanticSubtreeSource";
import type { SubtreeExtractionOptions } from "./SubtreeExtractionOptions";
import type { SubtreeExtractionResult } from "./SubtreeExtractionResult";

export interface SemanticSubtreeExtractionService
{
  extract(source: SemanticSubtreeSource, options: SubtreeExtractionOptions): SubtreeExtractionResult;
}
