import type { McpToolDescriptor } from "./McpToolDescriptor";

export interface McpToolSelectionInput
{
  readonly serverId: string;
  readonly stableKey: string;
  readonly displayName: string;
  readonly allowedTools: readonly string[] | null;
  readonly deniedTools: readonly string[];
  readonly tools: readonly McpToolDescriptor[];
  readonly usedNames: ReadonlySet<string>;
}
