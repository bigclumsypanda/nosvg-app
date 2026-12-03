import type { McpToolBinding } from "@/Application/Mcp/Interfaces/McpToolBinding";

import type { McpServerCallContext } from "./McpServerCallContext";

export interface ProjectMcpCallRequest
{
  readonly binding: McpToolBinding;
  readonly resolve: () => McpToolBinding | undefined;
  readonly arguments: Readonly<Record<string, unknown>>;
  readonly requestId: string;
  readonly call: McpServerCallContext;
}
