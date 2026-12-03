import type { ProjectMcpServerRepository } from "@/Application/Persistence/Interfaces/ProjectMcpServerRepository";

import type { McpClientFactory } from "./McpClientFactory";
import type { McpSecretStorePort } from "./McpSecretStorePort";

export interface ProjectMcpServiceDependencies
{
  readonly repository: ProjectMcpServerRepository;
  readonly secretStore: McpSecretStorePort;
  readonly clientFactory: McpClientFactory;
  readonly now?: () => string;
  readonly newId?: () => string;
}
