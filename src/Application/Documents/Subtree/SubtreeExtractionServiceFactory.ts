import type { SemanticSubtreeExtractionService } from "../Interfaces/SemanticSubtreeExtractionService";
import { SubtreeSemanticExtractor } from "./SubtreeSemanticExtractor";

export class SubtreeExtractionServiceFactory
{
  static create(): SemanticSubtreeExtractionService
  {
    return {
      extract(source, options)
      {
        return SubtreeSemanticExtractor.extract(source, options);
      },
    };
  }
}
