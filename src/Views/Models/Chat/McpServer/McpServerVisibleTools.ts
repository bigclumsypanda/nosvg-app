import type { McpServerToolGroup } from "../Interfaces/McpServerToolGroup";

import { MCP_SERVER_TOOL_GROUPS } from "./Config/McpServerToolGroups";

export class McpServerVisibleTools
{
  static groups(hidden: ReadonlySet<string>): readonly McpServerToolGroup[]
  {
    return MCP_SERVER_TOOL_GROUPS
      .map((group) => ({ ...group, tools: group.tools.filter((tool) => !hidden.has(tool)) }))
      .filter((group) => group.tools.length > 0);
  }
}
