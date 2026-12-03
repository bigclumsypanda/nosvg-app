import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";

export interface McpServerToolSet
{
  readonly tools: readonly NoSvgBoundTool[];
  readonly contextKey: string;
  readonly isCurrent: () => boolean;
  readonly currentRevision?: (input: Readonly<Record<string, unknown>>) => number;
}
