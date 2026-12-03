import type { McpBindingSources } from "./McpBindingSources";
import type { McpToolBinding } from "./McpToolBinding";
import type { McpToolIssue } from "./McpToolIssue";

export interface McpBindingTarget
{
  readonly usedNames: Set<string>;
  readonly bindings: McpToolBinding[];
  readonly issues: McpToolIssue[];
  readonly sources: McpBindingSources;
}
