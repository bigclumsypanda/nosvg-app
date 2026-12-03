import type { McpAuthMode } from "../Types/McpAuthMode";
import type { McpTransportPolicy } from "../Types/McpTransportPolicy";

export interface McpServerDraft
{
  readonly id: string | null;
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
}
