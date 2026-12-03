import type { McpAuthMode } from "../Types/McpAuthMode";
import type { McpTransportPolicy } from "../Types/McpTransportPolicy";

export interface McpServerConfig
{
  readonly id: string;
  readonly stableKey: string;
  readonly displayName: string;
  readonly url: string;
  readonly transportPolicy: McpTransportPolicy;
  readonly authMode: McpAuthMode;
  readonly secretRef: string | null;
  readonly timeoutMs: number;
  readonly allowedTools: readonly string[] | null;
  readonly deniedTools: readonly string[];
}
