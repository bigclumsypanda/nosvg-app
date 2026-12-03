import type { McpToolIssueCode } from "../Types/McpToolIssueCode";

export interface McpServerToolState
{
  readonly name: string;
  readonly description: string;
  readonly enabled: boolean;
  readonly registered: boolean;
  readonly issue: McpToolIssueCode | null;
}
