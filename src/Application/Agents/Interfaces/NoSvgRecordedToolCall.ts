import type { NoSvgToolResultCategory } from "../Types/NoSvgToolResultCategory";

export interface NoSvgRecordedToolCall
{
  readonly toolName: string;
  readonly toolCallId: string;
  readonly category: NoSvgToolResultCategory;
  readonly operationId?: string;
  readonly durationMs: number;
}
