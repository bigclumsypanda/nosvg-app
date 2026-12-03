import { describe, expect, it } from "vitest";

import { McpServerWire } from "@/Infrastructure/Native/Tauri/Models/McpServerWire";

describe("McpServerWire", () => {
  it("decodes forwarded list, call and cancel requests", () => {
    expect(McpServerWire.toRequest({ kind: "listTools", requestId: "mcp-1" })).toEqual({ kind: "listTools", requestId: "mcp-1" });
    expect(McpServerWire.toRequest({ kind: "cancelCall", requestId: "mcp-2" })).toEqual({ kind: "cancelCall", requestId: "mcp-2" });

    expect(McpServerWire.toRequest({ kind: "callTool", requestId: "mcp-2", name: "get_layer", arguments: { layerId: "door" }, clientName: "claude-code" })).toEqual({
      kind: "callTool",
      requestId: "mcp-2",
      name: "get_layer",
      arguments: { layerId: "door" },
      clientName: "claude-code",
    });
  });

  it("drops malformed requests instead of trusting them", () => {
    expect(McpServerWire.toRequest(null)).toBeNull();
    expect(McpServerWire.toRequest({ kind: "callTool", requestId: "mcp-3" })).toBeNull();
    expect(McpServerWire.toRequest({ kind: "shell", requestId: "mcp-4" })).toBeNull();
    expect(McpServerWire.toRequest({ kind: "listTools", requestId: 5 })).toBeNull();
  });

  it("decodes the server status and treats anything unexpected as stopped", () => {
    expect(McpServerWire.toStatus({ state: "running", url: "http://127.0.0.1:7430/mcp", exposure: "loopback", port: 7430 })).toEqual({
      state: "running",
      url: "http://127.0.0.1:7430/mcp",
      exposure: "loopback",
      port: 7430,
    });

    expect(McpServerWire.toStatus({ state: "running", url: "x", exposure: "internet", port: 1 })).toEqual({ state: "stopped" });
    expect(McpServerWire.toStatus({ state: "stopped" })).toEqual({ state: "stopped" });
  });
});
