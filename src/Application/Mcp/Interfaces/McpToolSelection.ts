import type { McpToolIssue } from "./McpToolIssue";
import type { McpToolRegistration } from "./McpToolRegistration";

export interface McpToolSelection
{
  readonly registrations: readonly McpToolRegistration[];
  readonly issues: readonly McpToolIssue[];
}
