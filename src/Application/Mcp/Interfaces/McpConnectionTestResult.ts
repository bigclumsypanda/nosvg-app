import type { McpServerToolState } from "./McpServerToolState";
import type { McpToolIssue } from "./McpToolIssue";

export interface McpConnectionTestResult
{
  readonly ok: boolean;
  readonly serverName: string | null;
  readonly serverVersion: string | null;
  readonly protocolVersion: string | null;
  readonly toolCount: number;
  readonly registeredToolCount: number;
  readonly issues: readonly McpToolIssue[];
  readonly tools: readonly McpServerToolState[];
  readonly message: string | null;
}
