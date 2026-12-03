import type { McpServerToolPreset } from "../Interfaces/McpServerToolPreset";
import { MCP_SERVER_TOOL_CATALOGUE, MCP_SERVER_TOOL_PRESETS } from "./Config/McpServerToolPresets";

export class McpServerToolPresetMatcher
{
  static active(disabled: ReadonlySet<string>): McpServerToolPreset | null
  {
    const enabled = MCP_SERVER_TOOL_CATALOGUE.filter((tool) => !disabled.has(tool));

    return MCP_SERVER_TOOL_PRESETS.find((preset) => McpServerToolPresetMatcher.sameTools(preset.tools, enabled)) ?? null;
  }

  static disabledBy(preset: McpServerToolPreset): readonly string[]
  {
    const kept = new Set(preset.tools);

    return MCP_SERVER_TOOL_CATALOGUE.filter((tool) => !kept.has(tool));
  }

  private static sameTools(left: readonly string[], right: readonly string[]): boolean
  {
    const rightSet = new Set(right);

    return left.length === right.length && left.every((tool) => rightSet.has(tool));
  }
}
