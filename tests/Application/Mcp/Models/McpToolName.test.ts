import { describe, expect, it } from "vitest";

import { MCP_MAX_TOOL_NAME_LENGTH } from "@/Application/Mcp/Config/McpConfig";
import { McpToolName } from "@/Application/Mcp/Models/McpToolName";

describe("McpToolName", () => {
  it("namespaces a tool under its server key", () => {
    expect(McpToolName.forTool("tracker", "list_tasks")).toBe("mcp_tracker_list_tasks");
  });

  it("sanitizes tool names that are not model-safe", () => {
    expect(McpToolName.forTool("tracker", "tasks.list")).toBe("mcp_tracker_tasks_list");
  });

  it("keeps tools from different servers distinct", () => {
    expect(McpToolName.forTool("alpha", "search")).not.toBe(McpToolName.forTool("beta", "search"));
  });

  it("bounds long names deterministically", () => {
    const long = "x".repeat(200);
    const first = McpToolName.forTool("server", long);

    expect(first.length).toBeLessThanOrEqual(MCP_MAX_TOOL_NAME_LENGTH);
    expect(McpToolName.forTool("server", long)).toBe(first);
    expect(McpToolName.isNamespaced(first)).toBe(true);
  });

  it("recognizes only its own namespace", () => {
    expect(McpToolName.isNamespaced("mcp_server_tool")).toBe(true);
    expect(McpToolName.isNamespaced("get_layer")).toBe(false);
    expect(McpToolName.isNamespaced("mcp")).toBe(false);
  });
});
