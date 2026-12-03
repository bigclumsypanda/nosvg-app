import type { McpProjectAccess } from "./McpProjectAccess";
import type { McpServerConfig } from "./McpServerConfig";
import type { McpToolBinding } from "./McpToolBinding";
import type { RemoteMcpSnapshot } from "./RemoteMcpSnapshot";

export interface RemoteMcpManager
{
  activate(projectId: string, servers: readonly McpServerConfig[]): Promise<RemoteMcpSnapshot>;
  reconnect(serverId: string): Promise<RemoteMcpSnapshot>;
  recover(projectId: string): Promise<void>;
  refresh(projectId: string): Promise<RemoteMcpSnapshot>;
  useProject(access: ((projectId: string) => McpProjectAccess | null) | null): void;
  snapshot(): RemoteMcpSnapshot;
  bindings(): readonly McpToolBinding[];
  subscribe(listener: (snapshot: RemoteMcpSnapshot) => void): () => void;
  deactivate(): Promise<void>;
}
