import type { SubtreeExtractionWarningCode } from "../Types/SubtreeExtractionWarningCode";

export interface SubtreeExtractionWarning
{
  readonly code: SubtreeExtractionWarningCode;
  readonly message: string;
}
