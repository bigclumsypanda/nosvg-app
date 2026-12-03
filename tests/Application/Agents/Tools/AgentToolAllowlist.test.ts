import { describe, expect, it } from "vitest";

import { FORBIDDEN_AGENT_TOOL_NAMES, PROJECT_RESOURCE_TOOL_NAMES, SVG_EDITOR_TOOL_NAMES } from "@/Application/Agents/Config/AgentToolNames";
import { AgentToolAllowlist } from "@/Application/Agents/Tools/AgentToolAllowlist";
import { MCP_TOOL_NAME_PATTERN } from "@/Application/Mcp/Config/McpConfig";

describe("AgentToolAllowlist", () => {
  it("allows every known local document and project-resource tool", () => {
    expect(() => AgentToolAllowlist.assertNoForbidden([...SVG_EDITOR_TOOL_NAMES, ...PROJECT_RESOURCE_TOOL_NAMES])).not.toThrow();
  });

  it("allows a namespaced remote MCP tool name", () => {
    expect(() => AgentToolAllowlist.assertNoForbidden(["mcp_tracker_list_tasks"])).not.toThrow();
  });

  it("rejects a forbidden host-capability tool name", () => {
    for (const name of FORBIDDEN_AGENT_TOOL_NAMES) {
      expect(() => AgentToolAllowlist.assertNoForbidden([name])).toThrow(`tool '${name}' is not an allowed NoSVG tool`);
    }
  });

  it("rejects a disguised variant of a forbidden capability", () => {
    expect(() => AgentToolAllowlist.assertNoForbidden(["fs_read"])).toThrow();
  });

  it("rejects a tool name that is neither a known local tool nor MCP-namespaced", () => {
    expect(() => AgentToolAllowlist.assertNoForbidden(["totally_made_up_tool"])).toThrow();
  });

  it("never defines a local tool name inside the reserved MCP namespace", () => {
    const localToolNames = [...SVG_EDITOR_TOOL_NAMES, ...PROJECT_RESOURCE_TOOL_NAMES];
    const collisions = localToolNames.filter((name) => MCP_TOOL_NAME_PATTERN.test(name));

    expect(collisions).toEqual([]);
  });
});
