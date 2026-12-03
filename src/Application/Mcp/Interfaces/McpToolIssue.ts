import type { McpToolIssueCode } from "../Types/McpToolIssueCode";

export interface McpToolIssue
{
  readonly code: McpToolIssueCode;
  readonly serverId: string;
  readonly serverDisplayName: string;
  readonly toolName: string;
  readonly detail: string;
}
