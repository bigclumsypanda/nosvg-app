import type { McpToolPolicyLists } from "../Interfaces/McpToolPolicyLists";

export class McpToolPolicy
{
  static isEnabled(policy: McpToolPolicyLists, toolName: string): boolean
  {
    if (policy.deniedTools.includes(toolName)) {
      return false;
    }

    return policy.allowedTools === null || policy.allowedTools.includes(toolName);
  }

  static withTools(policy: McpToolPolicyLists, toolNames: readonly string[], enabled: boolean): McpToolPolicyLists
  {
    if (!enabled) {
      return { allowedTools: policy.allowedTools, deniedTools: McpToolPolicy.union(policy.deniedTools, toolNames) };
    }

    const deniedTools = policy.deniedTools.filter((name) => !toolNames.includes(name));
    const allowedTools = policy.allowedTools === null ? null : McpToolPolicy.union(policy.allowedTools, toolNames);

    return { allowedTools, deniedTools };
  }

  private static union(names: readonly string[], added: readonly string[]): readonly string[]
  {
    return [...names, ...added.filter((name) => !names.includes(name))];
  }
}
