import type { McpClientFactory } from "@/Application/Mcp/Interfaces/McpClientFactory";
import type { McpSecretStorePort } from "@/Application/Mcp/Interfaces/McpSecretStorePort";

import type { RemoteMcpManager } from "./RemoteMcpManager";

export interface McpServices
{
  readonly clientFactory: McpClientFactory;
  readonly secretStore: McpSecretStorePort;
  readonly runtime: RemoteMcpManager;
}
