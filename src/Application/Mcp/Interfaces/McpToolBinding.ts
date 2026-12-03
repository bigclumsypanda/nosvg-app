import type { McpCallResult } from "./McpCallResult";

export interface McpToolBinding
{
  readonly modelName: string;
  readonly serverId: string;
  readonly serverDisplayName: string;
  readonly toolName: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  readonly readOnly: boolean | null;
  readonly call: (args: Readonly<Record<string, unknown>>, signal?: AbortSignal, options?: { readonly interactive?: boolean }) => Promise<McpCallResult>;
}
