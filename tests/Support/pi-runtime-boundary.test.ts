import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SRC_ROOT = join(REPO_ROOT, "src");
const RUST_SRC_ROOT = join(REPO_ROOT, "src-tauri", "src");

function walk(directory: string): string[]
{
  const files: string[] = [];

  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);

    if (statSync(path).isDirectory()) {
      files.push(...walk(path));
      continue;
    }

    files.push(path);
  }

  return files;
}

function readAll(directory: string, extensions: readonly string[]): { path: string; content: string }[]
{
  return walk(directory)
    .filter((path) => extensions.includes(extname(path)))
    .map((path) => ({ path, content: readFileSync(path, "utf8") }));
}

function relative(path: string): string
{
  return path.slice(REPO_ROOT.length);
}

describe("browser Pi runtime boundary", () => {
  it("never references the removed native agent commands or embedded runner", () => {
    const forbidden = [
      "agent.start_turn",
      "agent.cancel_turn",
      "agent.tool_result",
      "AGENT_TOOL_CALL_EVENT",
      "EmbeddedDocumentAgentRunner",
      "AgentAdapter",
    ];

    const offenders: string[] = [];

    for (const file of readAll(SRC_ROOT, [".ts", ".tsx"])) {
      if (file.path.includes("Infrastructure/Native/Tauri")) {
        continue;
      }

      for (const token of forbidden) {
        if (file.content.includes(token)) {
          offenders.push(`${relative(file.path)} → ${token}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it("keeps the Rust crate free of the Goose agent runtime and its crates", () => {
    const offenders: string[] = [];
    const mcpServerRoot = join(RUST_SRC_ROOT, "mcp_server");

    for (const file of readAll(RUST_SRC_ROOT, [".rs"])) {
      const rmcpOutsideServer = /rmcp/i.test(file.content) && !file.path.startsWith(mcpServerRoot);

      if (/\bgoose|goosed|\bgdk\b/i.test(file.content) || rmcpOutsideServer) {
        offenders.push(relative(file.path));
      }
    }

    const cargo = readFileSync(join(REPO_ROOT, "src-tauri", "Cargo.toml"), "utf8");

    expect(offenders).toEqual([]);
    expect(cargo).not.toMatch(/goose/);
    expect(() => statSync(join(RUST_SRC_ROOT, "agent"))).toThrow();
  });

  it("uses rmcp only as a server-only protocol layer that proxies tools to the webview", () => {
    const cargo = readFileSync(join(REPO_ROOT, "src-tauri", "Cargo.toml"), "utf8");
    const rmcpLine = cargo.split("\n").find((line) => line.startsWith("rmcp ")) ?? "";
    const serverSources = readAll(join(RUST_SRC_ROOT, "mcp_server"), [".rs"]);

    expect(rmcpLine).toContain("default-features = false");
    expect(rmcpLine).not.toMatch(/client|child-process|macros/);

    for (const file of serverSources) {
      expect(/#\[tool\b|#\[tool_router|#\[tool_handler|rmcp::ServiceExt|serve_client/.test(file.content), `${relative(file.path)} must not define tools or clients`).toBe(false);
    }
  });

  it("keeps the Pi application engine free of Tauri, Node and native imports", () => {
    const piRoot = join(SRC_ROOT, "Application", "Agents", "Pi");

    const forbidden = [
      { label: "@tauri-apps", pattern: /@tauri-apps/ },
      { label: "__TAURI__", pattern: /__TAURI__/ },
      { label: "node: builtin", pattern: /from\s+"node:/ },
      { label: "Infrastructure/Composition import", pattern: /from\s+"@\/(Infrastructure|Composition)/ },
    ];

    for (const file of readAll(piRoot, [".ts"])) {
      for (const rule of forbidden) {
        expect(rule.pattern.test(file.content), `${relative(file.path)} must not reference ${rule.label}`).toBe(false);
      }
    }
  });
});
