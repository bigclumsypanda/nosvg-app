import { MCP_MAX_TOOLS_PER_SERVER } from "../Config/McpConfig";
import type { McpServerToolState } from "../Interfaces/McpServerToolState";
import type { McpToolDescriptor } from "../Interfaces/McpToolDescriptor";
import type { McpToolIssue } from "../Interfaces/McpToolIssue";
import { McpToolCatalog } from "./McpToolCatalog";
import { McpToolPolicy } from "./McpToolPolicy";

export class McpToolStates
{
  static build(input: {
    readonly server: { readonly id: string; readonly stableKey: string; readonly allowedTools: readonly string[] | null; readonly deniedTools: readonly string[] };
    readonly tools: readonly McpToolDescriptor[];
    readonly registered: ReadonlySet<string>;
    readonly issues: readonly McpToolIssue[];
  }): readonly McpServerToolState[]
  {
    const { server, tools, registered, issues } = input;

    return tools.map((tool, index): McpServerToolState => {
      const rejected = issues.find((issue) => issue.serverId === server.id && issue.toolName === tool.name)?.code ?? null;
      const overLimit = index >= MCP_MAX_TOOLS_PER_SERVER ? "tool-limit-exceeded" : null;
      const isRegistered = registered.has(tool.name);

      return {
        name: tool.name,
        description: tool.description,
        enabled: McpToolPolicy.isEnabled(server, tool.name),
        registered: isRegistered,
        issue: rejected ?? overLimit ?? (isRegistered ? null : McpToolCatalog.unusable(server.stableKey, tool)),
      };
    });
  }
}
