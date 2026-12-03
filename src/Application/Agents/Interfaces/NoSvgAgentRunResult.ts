import type { NoSvgGenerationOutcome } from "../Types/NoSvgGenerationOutcome";
import type { NoSvgAgentStepRecord } from "./NoSvgAgentStepRecord";

export interface NoSvgAgentRunResult
{
  readonly outcome: NoSvgGenerationOutcome;
  readonly finalText: string;
  readonly steps: readonly NoSvgAgentStepRecord[];
  readonly committedOperationIds: readonly string[];
  readonly eventsDelivered: number;
  readonly message?: string;
  readonly truncated?: boolean;
}
