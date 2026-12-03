import type { McpServerRuntimeState } from "@/Application/Mcp/Interfaces/McpServerRuntimeState";
import type { McpToolBinding } from "@/Application/Mcp/Interfaces/McpToolBinding";

export interface ProjectMcpServerTools
{
  readonly server: McpServerRuntimeState;
  readonly tools: readonly McpToolBinding[];
}
