import { MCP_CLIENT_SERVER_NAME } from "../Config/McpServerViewConfig";
import type { McpClientSetupGuide } from "./Interfaces/McpClientSetupGuide";
import type { McpClientId } from "./Types/McpClientId";

export class McpClientSetup
{
  static forClient(id: McpClientId, url: string): McpClientSetupGuide
  {
    switch (id) {
      case "claude-desktop":
        return McpClientSetup.config({ mcpServers: { [MCP_CLIENT_SERVER_NAME]: { command: "npx", args: ["-y", "mcp-remote", url, ...McpClientSetup.bridgeFlags(url)] } } });

      case "cursor":
        return { ...McpClientSetup.config({ mcpServers: { [MCP_CLIENT_SERVER_NAME]: { url } } }), installLink: McpClientSetup.base64Link("cursor://anysphere.cursor-deeplink/mcp/install", { url }) };

      case "vscode": {
        const entry = JSON.stringify({ name: MCP_CLIENT_SERVER_NAME, type: "http", url });
        const command = `code --add-mcp '${entry}'`;

        return { value: command, format: "command", installLink: `vscode:mcp/install?${encodeURIComponent(entry)}` };
      }

      case "lm-studio":
        return { ...McpClientSetup.config({ mcpServers: { [MCP_CLIENT_SERVER_NAME]: { url } } }), installLink: McpClientSetup.base64Link("lmstudio://add_mcp", { url }) };

      case "windsurf":
        return McpClientSetup.config({ mcpServers: { [MCP_CLIENT_SERVER_NAME]: { serverUrl: url } } });

      case "zed":
        return McpClientSetup.config({ context_servers: { [MCP_CLIENT_SERVER_NAME]: { url } } });

      case "claude-code":
        return McpClientSetup.command(`claude mcp add --transport http ${MCP_CLIENT_SERVER_NAME} ${url}`);

      case "codex":
        return McpClientSetup.command(`codex mcp add ${MCP_CLIENT_SERVER_NAME} --url ${url}`);

      case "gemini-cli":
        return McpClientSetup.command(`gemini mcp add --transport http ${MCP_CLIENT_SERVER_NAME} ${url}`);

      case "opencode":
        return McpClientSetup.config({ mcp: { [MCP_CLIENT_SERVER_NAME]: { type: "remote", url } } });

      case "other":
        return McpClientSetup.config({ mcpServers: { [MCP_CLIENT_SERVER_NAME]: { type: "http", url } } });
    }
  }

  private static command(command: string): McpClientSetupGuide
  {
    return { value: command, format: "command" };
  }

  private static config(entry: unknown): McpClientSetupGuide
  {
    return { value: JSON.stringify(entry, null, 2), format: "json" };
  }

  private static base64Link(base: string, entry: unknown): string
  {
    const config = btoa(JSON.stringify(entry));

    return `${base}?name=${encodeURIComponent(MCP_CLIENT_SERVER_NAME)}&config=${encodeURIComponent(config)}`;
  }

  // mcp-remote refuses plain http except on this computer; a network address needs --allow-http.
  private static bridgeFlags(url: string): readonly string[]
  {
    try {
      const host = new URL(url).hostname;

      return host === "127.0.0.1" || host === "localhost" || host === "[::1]" ? [] : ["--allow-http"];
    } catch {
      return [];
    }
  }
}
