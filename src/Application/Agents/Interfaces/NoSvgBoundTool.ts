import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { NoSvgToolDefinition } from "./NoSvgToolDefinition";

export interface NoSvgBoundTool extends NoSvgToolDefinition
{
  readonly handle: NoSvgToolHandler;
  readonly verbatimResult?: boolean;
  readonly completeInput?: (input: Record<string, unknown>) => Record<string, unknown>;
}
