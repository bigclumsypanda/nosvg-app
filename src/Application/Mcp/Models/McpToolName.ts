import { MCP_MAX_TOOL_NAME_LENGTH, MCP_TOOL_NAME_PATTERN, MCP_TOOL_NAME_PREFIX } from "../Config/McpConfig";

export class McpToolName
{
  static forTool(serverKey: string, toolName: string): string
  {
    const server = McpToolName.sanitize(serverKey);
    const tool = McpToolName.sanitize(toolName);
    const composed = `${MCP_TOOL_NAME_PREFIX}${server}_${tool}`;

    if (composed.length <= MCP_MAX_TOOL_NAME_LENGTH) {
      return composed;
    }

    const hash = McpToolName.hash(`mcp_${server}_${toolName}`);
    const suffix = `_${hash}`;
    const budget = MCP_MAX_TOOL_NAME_LENGTH - MCP_TOOL_NAME_PREFIX.length - server.length - 1 - suffix.length;

    if (budget <= 0) {
      return `${MCP_TOOL_NAME_PREFIX}${server}`.slice(0, MCP_MAX_TOOL_NAME_LENGTH);
    }

    return `${MCP_TOOL_NAME_PREFIX}${server}_${tool.slice(0, budget)}${suffix}`;
  }

  static isNamespaced(name: string): boolean
  {
    return MCP_TOOL_NAME_PATTERN.test(name);
  }

  private static sanitize(value: string): string
  {
    const sanitized = value.replace(/[^A-Za-z0-9_-]/g, "_");

    return sanitized.length === 0 ? "tool" : sanitized;
  }

  private static hash(value: string): string
  {
    let hash = 2_166_136_261;

    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16_777_619);
    }

    return (hash >>> 0).toString(16).padStart(8, "0");
  }
}
