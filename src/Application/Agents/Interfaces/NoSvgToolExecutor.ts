import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";
import type { NoSvgBoundTool } from "./NoSvgBoundTool";
import type { NoSvgRecordedToolCall } from "./NoSvgRecordedToolCall";

export interface NoSvgToolExecutor
{
  readonly definitions: readonly NoSvgBoundTool[];
  execute(name: string, input: unknown, toolCallId: string, signal?: AbortSignal): Promise<NoSvgToolOutcome>;
  records(): readonly NoSvgRecordedToolCall[];
}
