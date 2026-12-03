import { describe, expect, it } from "vitest";

import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { McpServerResultMapper } from "@/Application/McpServer/Models/McpServerResultMapper";

function tool(name: string, kind: NoSvgBoundTool["kind"], hints?: NoSvgBoundTool["hints"]): NoSvgBoundTool
{
  return {
    name,
    kind,
    ...(hints === undefined ? {} : { hints }),
    description: `${name} tool`,
    inputSchema: { type: "object", properties: {} },
    validate: (input) => ({ ok: true, value: input as Record<string, unknown> }),
    handle: () => Promise.resolve({ ok: true }),
  };
}

describe("McpServerResultMapper", () => {
  it("takes the destructive and open-world hints from the tool's definition, not its name", () => {
    expect(McpServerResultMapper.toDescriptor(tool("get_layer", "read")).annotations).toEqual({ readOnlyHint: true, destructiveHint: false });
    expect(McpServerResultMapper.toDescriptor(tool("delete_layer", "mutation")).annotations).toEqual({ readOnlyHint: false, destructiveHint: false });
    expect(McpServerResultMapper.toDescriptor(tool("remove", "mutation", { destructive: true })).annotations).toEqual({ readOnlyHint: false, destructiveHint: true });
    expect(McpServerResultMapper.toDescriptor(tool("install", "mutation", { openWorld: true })).annotations).toEqual({ readOnlyHint: false, destructiveHint: false, openWorldHint: true });
  });

  it("returns summary, JSON payload and render image like the embedded agent sees them", () => {
    const result = McpServerResultMapper.toCallResult({
      ok: true,
      summary: "Rendered door",
      data: { layerId: "door", diagnostics: { ms: 4 }, image: { mediaType: "image/png", dataBase64: "AAAA" } },
    });

    expect(result).toEqual({
      isError: false,
      content: [
        { type: "text", text: 'Rendered door\n{"layerId":"door"}' },
        { type: "image", mimeType: "image/png", data: "AAAA" },
      ],
    });
  });

  it("maps failures to readable tool errors", () => {
    expect(McpServerResultMapper.toCallResult({ ok: false, error: "layer 'door' does not exist" })).toEqual({
      isError: true,
      content: [{ type: "text", text: "layer 'door' does not exist" }],
    });
  });
});
