import type { McpServerToolPresetId } from "../Types/McpServerToolPresetId";

export interface McpServerToolPreset
{
  readonly id: McpServerToolPresetId;
  readonly tools: readonly string[];
}
