import { describe, expect, it } from "vitest";

import type { McpToolBinding } from "@/Application/Mcp/Interfaces/McpToolBinding";
import { ProjectMcpToolExposure } from "@/Application/McpServer/Models/ProjectMcpToolExposure";
import { DEFAULT_MCP_SERVER_PREFERENCE } from "@/Application/Preferences/Config/McpServerPreferenceConfig";

const SEARCH: McpToolBinding = {
  modelName: "mcp_docs_search",
  serverId: "docs",
  serverDisplayName: "Docs",
  toolName: "search",
  description: "Search",
  inputSchema: { type: "object" },
  readOnly: null,
  call: () => Promise.resolve({ isError: false, content: [], structuredContent: null }),
};

describe("ProjectMcpToolExposure", () => {
  it("shares on the user's switch, and never the tools of another project", () => {
    const shared = { ...DEFAULT_MCP_SERVER_PREFERENCE, shareProjectServers: true };

    expect(ProjectMcpToolExposure.allowed(DEFAULT_MCP_SERVER_PREFERENCE)).toBe(false);
    expect(ProjectMcpToolExposure.allowed(shared)).toBe(true);
    expect(ProjectMcpToolExposure.allowed({ ...shared, exposure: "network" })).toBe(true);

    let open = "p1";

    const exposure = new ProjectMcpToolExposure({
      runtime: { snapshot: () => ({ projectId: "p1", servers: [], issues: [] }), bindings: () => [SEARCH] },
      currentProjectId: () => open,
      isShared: () => true,
    });

    expect(exposure.bindings()).toEqual([SEARCH]);
    expect(ProjectMcpToolExposure.descriptor(SEARCH).annotations).toEqual({ openWorldHint: true });

    open = "p2";

    expect(exposure.bindings()).toEqual([]);
    expect(exposure.instructions()).toBeNull();
  });
});
