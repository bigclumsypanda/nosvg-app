import type { McpClientPort } from "./McpClientPort";
import type { McpProjectAccess } from "./McpProjectAccess";

export interface McpBindingSources
{
  readonly project: () => McpProjectAccess | null;
  readonly client: (serverId: string) => Promise<McpClientPort>;
}
