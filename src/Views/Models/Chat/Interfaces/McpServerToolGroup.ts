import type { McpServerToolGroupId } from "../Types/McpServerToolGroupId";

export interface McpServerToolGroup
{
  readonly id: McpServerToolGroupId;
  readonly tools: readonly string[];
}
