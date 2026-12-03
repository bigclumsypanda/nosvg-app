import type { FetchLike } from "@modelcontextprotocol/client";

import type { McpOAuthInteractionPort } from "@/Application/Mcp/Interfaces/McpOAuthInteractionPort";
import type { McpSecretStorePort } from "@/Application/Mcp/Interfaces/McpSecretStorePort";

export interface SdkMcpClientFactoryOptions
{
  readonly fetch?: FetchLike;
  readonly oauth?: {
    readonly interaction: McpOAuthInteractionPort;
    readonly secretStore: McpSecretStorePort;
  };
}
