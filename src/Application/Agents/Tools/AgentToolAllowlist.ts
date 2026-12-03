import { McpToolName } from "@/Application/Mcp/Models/McpToolName";

import {
  CHAT_ATTACHMENT_TOOL_SET,
  CHAT_INQUIRY_TOOL_SET,
  FORBIDDEN_AGENT_TOOL_NAMES,
  FORBIDDEN_AGENT_TOOL_PATTERN,
  FRAME_MANAGEMENT_TOOL_SET,
  MCP_SERVER_ONLY_TOOL_SET,
  PROJECT_FILE_TOOL_SET,
  PROJECT_MUTATION_TOOL_SET,
  PROJECT_RESOURCE_TOOL_SET,
  READ_TOOL_SET,
  SVG_MUTATION_TOOL_NAMES,
} from "../Config/AgentToolNames";
import { EXPERIMENTAL_AGENT_TOOL_SET } from "../Config/ExperimentalAgentContributions";

// Remote MCP tools (mcp_<server>_<tool>) skip the host-capability check: they run remotely, gated by allow/deny lists.
export class AgentToolAllowlist
{
  static assertNoForbidden(toolNames: readonly string[]): void
  {
    for (const name of toolNames) {
      if (McpToolName.isNamespaced(name)) {
        continue;
      }

      if (
        FORBIDDEN_AGENT_TOOL_NAMES.includes(name)
        || FORBIDDEN_AGENT_TOOL_PATTERN.test(name)
        || AgentToolAllowlist.isUnknown(name)
      ) {
        throw new Error(`tool '${name}' is not an allowed NoSVG tool`);
      }
    }
  }

  private static isUnknown(name: string): boolean
  {
    return !READ_TOOL_SET.has(name)
      && !(SVG_MUTATION_TOOL_NAMES as readonly string[]).includes(name)
      && !FRAME_MANAGEMENT_TOOL_SET.has(name)
      && !PROJECT_MUTATION_TOOL_SET.has(name)
      && !PROJECT_RESOURCE_TOOL_SET.has(name)
      && !PROJECT_FILE_TOOL_SET.has(name)
      && !MCP_SERVER_ONLY_TOOL_SET.has(name)
      && !CHAT_ATTACHMENT_TOOL_SET.has(name)
      && !CHAT_INQUIRY_TOOL_SET.has(name)
      && !EXPERIMENTAL_AGENT_TOOL_SET.has(name);
  }
}
