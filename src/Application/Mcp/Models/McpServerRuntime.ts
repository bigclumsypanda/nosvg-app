import type { McpClientPort } from "../Interfaces/McpClientPort";
import type { McpServerConfig } from "../Interfaces/McpServerConfig";
import type { McpToolDescriptor } from "../Interfaces/McpToolDescriptor";
import type { McpConnectionStatus } from "../Types/McpConnectionStatus";

export interface McpServerRuntime
{
  config: McpServerConfig;
  status: McpConnectionStatus;
  client: McpClientPort | null;
  serverName: string | null;
  serverVersion: string | null;
  protocolVersion: string | null;
  tools: readonly McpToolDescriptor[];
  message: string | null;
  connectedAt: number | null;
  nextAttemptAt: number | null;
}
