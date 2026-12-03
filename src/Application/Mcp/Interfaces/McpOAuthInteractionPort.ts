import type { McpOAuthSession } from "./McpOAuthSession";

export interface McpOAuthInteractionPort
{
  prepare(): Promise<McpOAuthSession>;
}
