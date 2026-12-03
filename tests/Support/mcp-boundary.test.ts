import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));
// Run vite's JS entry via node: Node refuses .cmd shims without a shell (CVE-2024-27980), failing with EINVAL on Windows.
const VITE_CLI = join(REPO_ROOT, "node_modules", "vite", "bin", "vite.js");

const MCP_ROOTS = [
  join(REPO_ROOT, "src", "Application", "Mcp"),
  join(REPO_ROOT, "src", "Infrastructure", "Mcp"),
];

const FORBIDDEN = [
  "@modelcontextprotocol/client/stdio",
  "@modelcontextprotocol/sdk/client/stdio",
  "StdioClientTransport",
  "child_process",
  "node:child_process",
  "node:fs",
];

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

function readAll(directory: string): { path: string; content: string }[]
{
  return walk(directory)
    .filter((path) => [".ts", ".tsx"].includes(extname(path)))
    .map((path) => ({ path, content: readFileSync(path, "utf8") }));
}

describe("remote-only MCP boundary", () => {
  it("never imports a stdio/process or Node filesystem module", () => {
    const offenders: string[] = [];

    for (const root of MCP_ROOTS) {
      for (const file of readAll(root)) {
        for (const token of FORBIDDEN) {
          if (file.content.includes(token)) {
            offenders.push(`${file.path.slice(REPO_ROOT.length)} → ${token}`);
          }
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it("never advertises MCP filesystem roots", () => {
    const offenders = readAll(MCP_ROOTS[0]!)
      .filter((file) => /roots\/list|ListRootsResult|RootSchema/.test(file.content))
      .map((file) => file.path.slice(REPO_ROOT.length));

    expect(offenders).toEqual([]);
  });

  // Scan the bundle for stdio import specifiers only: the MCP SDK names bare identifiers in inert branches.
  it("never ships a stdio transport module in the built production bundle", () => {
    const outDir = mkdtempSync(join(tmpdir(), "nosvg-mcp-bundle-"));

    try {
      const result = spawnSync(process.execPath, [VITE_CLI, "build", "--bypass-lock", "--outDir", outDir], {
        cwd: REPO_ROOT,
        env: { ...process.env, VITE_APP_NAME: "NoSVG", VITE_APP_ENV: "production", VITE_APP_DEBUG: "false" },
        encoding: "utf8",
      });

      expect(result.error).toBeUndefined();
      expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);

      const bundleTokens = ["@modelcontextprotocol/client/stdio", "@modelcontextprotocol/sdk/client/stdio"];
      const offenders: string[] = [];

      for (const file of walk(outDir).filter((path) => [".js", ".mjs"].includes(extname(path)))) {
        const content = readFileSync(file, "utf8");

        for (const token of bundleTokens) {
          if (content.includes(token)) {
            offenders.push(`${file.slice(outDir.length)} → ${token}`);
          }
        }
      }

      expect(offenders).toEqual([]);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  }, 20_000);
});
