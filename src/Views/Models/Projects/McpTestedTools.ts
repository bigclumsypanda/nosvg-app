import type { McpServerToolState } from "@/Application/Mcp/Interfaces/McpServerToolState";
import type { McpToolPolicyLists } from "@/Application/Mcp/Interfaces/McpToolPolicyLists";
import { McpToolPolicy } from "@/Application/Mcp/Models/McpToolPolicy";

export class McpTestedTools
{
  static current(server: McpToolPolicyLists, tested: readonly McpServerToolState[]): readonly McpServerToolState[]
  {
    return tested.map((tool) => {
      const enabled = McpToolPolicy.isEnabled(server, tool.name);

      return { ...tool, enabled, registered: enabled && tool.issue === null };
    });
  }
}
