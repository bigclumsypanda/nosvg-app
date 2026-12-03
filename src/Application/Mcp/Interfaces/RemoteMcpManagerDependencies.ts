import type { McpClientFactory } from "./McpClientFactory";
import type { McpSecretStorePort } from "./McpSecretStorePort";

export interface RemoteMcpManagerDependencies
{
  readonly clientFactory: McpClientFactory;
  readonly secretStore: McpSecretStorePort;
}
