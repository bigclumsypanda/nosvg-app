import type { McpServerIssueCode } from "../Types/McpServerIssueCode";

export interface McpServerIssue
{
  readonly code: McpServerIssueCode;
  readonly serverId: string;
  readonly detail: string;
}
