import type { McpAuthMode } from "@/Application/Mcp/Types/McpAuthMode";
import type { McpTransportPolicy } from "@/Application/Mcp/Types/McpTransportPolicy";

export interface ProjectMcpServerRecord
{
  readonly id: string;
  readonly projectId: string;
  readonly stableKey: string;
  readonly displayName: string;
  readonly url: string;
  readonly enabled: boolean;
  readonly transportPolicy: McpTransportPolicy;
  readonly authMode: McpAuthMode;
  readonly secretRef: string | null;
  readonly timeoutMs: number;
  readonly allowedTools: readonly string[] | null;
  readonly deniedTools: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}
