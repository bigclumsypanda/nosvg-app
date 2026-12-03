import type { McpServerIssue } from "./McpServerIssue";
import type { McpServerView } from "./McpServerView";

export interface McpServerSaveResult
{
  readonly saved: boolean;
  readonly view: McpServerView | null;
  readonly issues: readonly McpServerIssue[];
}
