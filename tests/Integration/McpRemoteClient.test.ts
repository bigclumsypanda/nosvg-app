import { describe, expect, it } from "vitest";

import type { McpClientHandlers, McpClientPort } from "@/Application/Mcp/Interfaces/McpClientPort";
import { SdkMcpClientFactory } from "@/Infrastructure/Mcp/Models/SdkMcpClientFactory";

import { FakeMcpClientFactory } from "@test/Fakes/FakeMcpClientFactory";
import { FakeMcpHttpServer } from "@test/Fakes/FakeMcpHttpServer";

const TOOLS = [{ name: "search", description: "Search", inputSchema: { type: "object", properties: { q: { type: "string" } } }, readOnly: null }];

const handlers: McpClientHandlers = {
  onToolsChanged: () => undefined,
  onError: () => undefined,
  onClosed: () => undefined,
};

async function withServer<T>(server: FakeMcpHttpServer, run: (url: string) => Promise<T>): Promise<T>
{
  const url = await server.start();

  try {
    return await run(url);
  } finally {
    await server.stop();
  }
}

async function connect(url: string, overrides: Parameters<typeof FakeMcpClientFactory.serverConfig>[0] = {}): Promise<McpClientPort>
{
  return new SdkMcpClientFactory().connect({ config: FakeMcpClientFactory.serverConfig({ url, ...overrides }), authToken: null }, handlers);
}

describe("remote MCP client (Streamable HTTP)", () => {
  it("connects, lists tools and calls a tool", async () => {
    const server = new FakeMcpHttpServer({ tools: TOOLS });

    await withServer(server, async (url) => {
      const client = await connect(url);

      expect(client.handshake.serverName).toBe("fake");
      expect(client.handshake.serverVersion).toBe("1.0.0");
      expect((await client.listTools()).map((tool) => tool.name)).toEqual(["search"]);

      const result = await client.callTool({ name: "search", args: { q: "x" } });

      expect(result.isError).toBe(false);
      expect(result.content).toEqual([{ type: "text", text: "ok" }]);

      await client.close();
    });
  });

  it("surfaces an MCP tool error as an error result", async () => {
    const server = new FakeMcpHttpServer({ tools: TOOLS, failTool: true });

    await withServer(server, async (url) => {
      const client = await connect(url);
      const result = await client.callTool({ name: "search", args: {} });

      expect(result.isError).toBe(true);
      expect(result.content).toEqual([{ type: "text", text: "boom" }]);

      await client.close();
    });
  });

  it("times out a slow tool call", async () => {
    const server = new FakeMcpHttpServer({ tools: TOOLS, delayMs: 10_000 });

    await withServer(server, async (url) => {
      const client = await connect(url, { timeoutMs: 1_000 });

      await expect(client.callTool({ name: "search", args: {} })).rejects.toThrow();

      await client.close();
    });
  });

  it("propagates abort to an in-flight tool call", async () => {
    const server = new FakeMcpHttpServer({ tools: TOOLS, delayMs: 300 });

    await withServer(server, async (url) => {
      const client = await connect(url, { timeoutMs: 5_000 });
      const controller = new AbortController();

      controller.abort();

      await expect(client.callTool({ name: "search", args: {}, signal: controller.signal })).rejects.toThrow();

      await client.close();
    });
  });
});

describe("remote MCP client (legacy SSE fallback)", () => {
  it("falls back to SSE for a server that rejects Streamable HTTP", async () => {
    const server = new FakeMcpHttpServer({ mode: "sse", tools: TOOLS });

    await withServer(server, async (url) => {
      const client = await connect(url, { transportPolicy: "legacy-sse-fallback" });

      expect(client.handshake.serverName).toBe("fake");
      expect((await client.listTools()).map((tool) => tool.name)).toEqual(["search"]);

      const result = await client.callTool({ name: "search", args: { q: "x" } });

      expect(result.content).toEqual([{ type: "text", text: "ok" }]);

      await client.close();
    });
  });
});
