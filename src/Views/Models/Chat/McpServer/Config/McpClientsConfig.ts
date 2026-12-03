import type { McpClient } from "../Interfaces/McpClient";

export const MCP_CLIENTS: readonly McpClient[] = [
  { id: "claude-desktop", name: "Claude Desktop", kind: "app" },
  { id: "cursor", name: "Cursor", kind: "app" },
  { id: "vscode", name: "VS Code", kind: "app" },
  { id: "lm-studio", name: "LM Studio", kind: "app" },
  { id: "windsurf", name: "Windsurf", kind: "app" },
  { id: "zed", name: "Zed", kind: "app" },
  { id: "claude-code", name: "Claude Code", kind: "terminal" },
  { id: "codex", name: "Codex", kind: "terminal" },
  { id: "gemini-cli", name: "Gemini CLI", kind: "terminal" },
  { id: "opencode", name: "opencode", kind: "terminal" },
  { id: "other", name: "Other", kind: "terminal" },
];
