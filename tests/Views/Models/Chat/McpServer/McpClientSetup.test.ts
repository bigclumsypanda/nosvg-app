import { describe, expect, it } from "vitest";

import { McpClientSetup } from "@/Views/Models/Chat/McpServer/McpClientSetup";

const URL_LOCAL = "http://127.0.0.1:7430/mcp";

function base64Config(link: string): unknown
{
  const config = new URL(link.replace(/^[a-z]+:\/\/[^?]*/u, "https://x")).searchParams.get("config") ?? "";

  return JSON.parse(atob(config)) as unknown;
}

describe("McpClientSetup", () => {
  it("writes each client's own entry shape", () => {
    expect(JSON.parse(McpClientSetup.forClient("windsurf", URL_LOCAL).value)).toEqual({ mcpServers: { nosvg: { serverUrl: URL_LOCAL } } });
    expect(JSON.parse(McpClientSetup.forClient("zed", URL_LOCAL).value)).toEqual({ context_servers: { nosvg: { url: URL_LOCAL } } });
    expect(JSON.parse(McpClientSetup.forClient("opencode", URL_LOCAL).value)).toEqual({ mcp: { nosvg: { type: "remote", url: URL_LOCAL } } });
    expect(McpClientSetup.forClient("gemini-cli", URL_LOCAL).value).toBe(`gemini mcp add --transport http nosvg ${URL_LOCAL}`);
  });

  it("bridges Claude Desktop through mcp-remote, allowing plain http only for a network address", () => {
    expect(JSON.parse(McpClientSetup.forClient("claude-desktop", URL_LOCAL).value)).toEqual({ mcpServers: { nosvg: { command: "npx", args: ["-y", "mcp-remote", URL_LOCAL] } } });

    expect(JSON.parse(McpClientSetup.forClient("claude-desktop", "http://192.168.1.20:7430/mcp").value)).toMatchObject({
      mcpServers: { nosvg: { args: ["-y", "mcp-remote", "http://192.168.1.20:7430/mcp", "--allow-http"] } },
    });
  });

  it("builds the one-click install links Cursor, VS Code and LM Studio document", () => {
    const cursor = McpClientSetup.forClient("cursor", URL_LOCAL).installLink ?? "";
    const lmStudio = McpClientSetup.forClient("lm-studio", URL_LOCAL).installLink ?? "";
    const vscode = McpClientSetup.forClient("vscode", URL_LOCAL).installLink ?? "";

    expect(cursor.startsWith("cursor://anysphere.cursor-deeplink/mcp/install?name=nosvg&config=")).toBe(true);
    expect(base64Config(cursor)).toEqual({ url: URL_LOCAL });
    expect(lmStudio.startsWith("lmstudio://add_mcp?name=nosvg&config=")).toBe(true);
    expect(base64Config(lmStudio)).toEqual({ url: URL_LOCAL });
    expect(JSON.parse(decodeURIComponent(vscode.slice("vscode:mcp/install?".length)))).toEqual({ name: "nosvg", type: "http", url: URL_LOCAL });
    expect(McpClientSetup.forClient("windsurf", URL_LOCAL).installLink).toBeUndefined();
  });
});
