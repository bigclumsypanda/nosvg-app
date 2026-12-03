import type { NoSvgRecordedToolCall } from "./NoSvgRecordedToolCall";

export interface NoSvgAgentStepRecord
{
  readonly stepNumber: number;
  readonly text: string;
  readonly reasoningText?: string;
  readonly toolCalls: readonly NoSvgRecordedToolCall[];
  readonly inputTokens?: number;
  readonly outputTokens?: number;
}
