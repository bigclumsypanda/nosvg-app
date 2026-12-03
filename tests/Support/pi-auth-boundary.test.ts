import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const APPLICATION_AUTH_ROOT = join(REPO_ROOT, "src", "Application", "Providers", "Pi");
const HELPER_PORT = join(APPLICATION_AUTH_ROOT, "Interfaces", "PiAuthHelperPort.ts");

const FORBIDDEN_HELPER_TOKENS = [
  "child_process",
  "filesystem",
  "node:fs",
  "spawn",
  "shell",
  "mcp",
  "projectFiles",
  "getSession",
  "DocumentChatStore",
  "ScopedChatStore",
  "Agent",
];

function stripComments(content: string): string
{
  return content.replace(/\/\*[\s\S]*?\*\//gu, "").replace(/\/\/[^\n]*/gu, "");
}

describe("Pi auth-only helper boundary", () => {
  it("exposes only login and refresh on the helper port", () => {
    const content = stripComments(readFileSync(HELPER_PORT, "utf8"));

    expect(content).toMatch(/\blogin\s*\(/);
    expect(content).toMatch(/\brefresh\s*\(/);

    for (const token of FORBIDDEN_HELPER_TOKENS) {
      expect(content.includes(token), `helper port must not mention ${token}`).toBe(false);
    }
  });

  it("keeps the Pi application auth layer free of native and Node imports", () => {
    const files = [
      "Interfaces/PiAuthPort.ts",
      "Interfaces/PiAuthHelperPort.ts",
      "Interfaces/PiProviderRegistry.ts",
      "Types/PiAuthLoginRequest.ts",
      "Types/PiAuthOutcome.ts",
    ];

    for (const file of files) {
      const content = readFileSync(join(APPLICATION_AUTH_ROOT, file), "utf8");

      expect(content, `${file} must not import Tauri`).not.toMatch(/@tauri-apps|__TAURI__/);
      expect(content, `${file} must not import Node builtins`).not.toMatch(/from\s+"node:/);
      expect(content, `${file} must not import Infrastructure/Composition`).not.toMatch(/from\s+"@\/(Infrastructure|Composition)/);
    }
  });
});
