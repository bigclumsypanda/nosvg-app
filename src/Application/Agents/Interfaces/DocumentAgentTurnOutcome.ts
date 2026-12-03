import type { NoSvgAgentRunResult } from "./NoSvgAgentRunResult";

export interface DocumentAgentTurnOutcome
{
  readonly runId: string;
  readonly result: NoSvgAgentRunResult;
}
