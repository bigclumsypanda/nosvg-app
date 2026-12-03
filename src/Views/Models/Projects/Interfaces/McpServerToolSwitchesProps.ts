import type { McpServerToolState } from "@/Application/Mcp/Interfaces/McpServerToolState";

export interface McpServerToolSwitchesProps
{
  readonly serverId: string;
  readonly serverName: string;
  readonly tools: readonly McpServerToolState[];
  readonly onToggle: (toolNames: readonly string[], enabled: boolean) => void;
}
