import { describe, expect, it } from "vitest";

import type { McpToolDescriptor } from "@/Application/Mcp/Interfaces/McpToolDescriptor";
import { McpToolCatalog } from "@/Application/Mcp/Models/McpToolCatalog";

function tool(name: string, schema: Readonly<Record<string, unknown>> = { type: "object" }): McpToolDescriptor
{
  return { name, description: `${name} description`, inputSchema: schema, readOnly: null };
}

function select(input: {
  readonly tools: readonly McpToolDescriptor[];
  readonly allowedTools?: readonly string[] | null;
  readonly deniedTools?: readonly string[];
  readonly usedNames?: ReadonlySet<string>;
})
{
  return McpToolCatalog.select({
    serverId: "server-1",
    stableKey: "server",
    displayName: "Server",
    allowedTools: input.allowedTools ?? null,
    deniedTools: input.deniedTools ?? [],
    tools: input.tools,
    usedNames: input.usedNames ?? new Set(),
  });
}

describe("McpToolCatalog", () => {
  it("registers namespaced tools and keeps the original names", () => {
    const selection = select({ tools: [tool("list_tasks")] });

    expect(selection.registrations).toHaveLength(1);
    expect(selection.registrations[0]?.modelName).toBe("mcp_server_list_tasks");
    expect(selection.registrations[0]?.tool.name).toBe("list_tasks");
    expect(selection.issues).toEqual([]);
  });

  it("skips tools switched off without reporting them as problems", () => {
    const selection = select({ tools: [tool("delete_all")], deniedTools: ["delete_all"] });

    expect(selection.registrations).toEqual([]);
    expect(selection.issues).toEqual([]);
  });

  it("excludes tools outside a non-empty allowlist without registering them", () => {
    const selection = select({ tools: [tool("a"), tool("b")], allowedTools: ["a"] });

    expect(selection.registrations.map((entry) => entry.modelName)).toEqual(["mcp_server_a"]);
    expect(selection.issues).toEqual([]);
  });

  it("rejects an unsupported schema with a diagnostic", () => {
    const selection = select({ tools: [tool("bad", { type: "object", properties: { x: { $ref: "#/y" } } })] });

    expect(selection.registrations).toEqual([]);
    expect(selection.issues.map((issue) => issue.code)).toEqual(["schema-unsupported"]);
  });

  it("rejects a duplicate model-visible name", () => {
    const selection = select({ tools: [tool("dup")], usedNames: new Set(["mcp_server_dup"]) });

    expect(selection.registrations).toEqual([]);
    expect(selection.issues.map((issue) => issue.code)).toEqual(["tool-name-collision"]);
  });
});
