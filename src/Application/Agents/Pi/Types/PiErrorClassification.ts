import type { PiAgentErrorCategory } from "./PiAgentErrorCategory";

export interface PiErrorClassification
{
  readonly category: PiAgentErrorCategory;
  readonly retryable: boolean;
}
