import type { McpOAuthSession } from "@/Application/Mcp/Interfaces/McpOAuthSession";
import type { McpSecretStorePort } from "@/Application/Mcp/Interfaces/McpSecretStorePort";

export interface McpOAuthClientProviderDependencies
{
  readonly scope: string;
  readonly session: McpOAuthSession;
  readonly secretStore: McpSecretStorePort;
}
