import type { ProjectMcpServerRepository } from "@/Application/Persistence/Interfaces/ProjectMcpServerRepository";

import type { McpClientFactory } from "./McpClientFactory";
import type { McpSecretStorePort } from "./McpSecretStorePort";

export interface McpServiceFactoryOptions
{
  readonly repository: ProjectMcpServerRepository;
  readonly clientFactory: McpClientFactory;
  readonly secretStore: McpSecretStorePort;
  readonly now?: () => string;
  readonly newId?: () => string;
}
