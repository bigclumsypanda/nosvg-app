import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const TAURI_CONF = join(process.cwd(), "src-tauri", "tauri.conf.json");

const config = JSON.parse(readFileSync(TAURI_CONF, "utf8")) as {
  app?: { security?: { csp?: Record<string, string[]>; devCsp?: Record<string, string[]> } };
};

const csp = config.app?.security?.csp ?? {};
const devCsp = config.app?.security?.devCsp ?? {};

const EXPECTED_PRODUCTION_CSP = {
  "default-src": ["'self'"],
  "script-src": ["'self'"],
  "style-src": ["'self'"],
  "img-src": ["'self'", "data:", "blob:"],
  "font-src": ["'self'", "data:"],
  "connect-src": ["'self'", "ipc:", "http://ipc.localhost"],
  "object-src": ["'none'"],
  "base-uri": ["'none'"],
  "frame-src": ["'none'"],
  "frame-ancestors": ["'none'"],
  "form-action": ["'none'"],
} as const;

// Run vite's JS entry via node: Node refuses .cmd shims without a shell (CVE-2024-27980), failing with EINVAL on Windows.
const VITE_CLI = join(process.cwd(), "node_modules", "vite", "bin", "vite.js");

function runFrontendBuild(env: NodeJS.ProcessEnv, outDir: string)
{
  return spawnSync(process.execPath, [VITE_CLI, "build", "--bypass-lock", "--outDir", outDir], {
    cwd: process.cwd(),
    env,
    encoding: "utf8",
  });
}

describe("production Content Security Policy", () => {
  it("matches the exact production directive set", () => {
    expect(config.app?.security?.csp).toBeDefined();
    expect(csp).toEqual(EXPECTED_PRODUCTION_CSP);
  });

  it("contains no unsafe script or style execution tokens", () => {
    for (const directive of ["script-src", "style-src"] as const) {
      for (const token of ["'unsafe-inline'", "'unsafe-eval'"]) {
        expect(csp[directive]?.includes(token), `${directive} must not contain ${token}`).toBe(false);
      }
    }
  });

  it("forbids remote and wildcard image/font sources", () => {
    for (const directive of ["img-src", "font-src"] as const) {
      for (const entry of csp[directive] ?? []) {
        expect(entry).not.toContain("*");
        expect(entry).not.toMatch(/^https?:/);
      }
    }
  });

  it("locks down objects, base URIs, framing and forms", () => {
    expect(csp["object-src"]).toEqual(["'none'"]);
    expect(csp["base-uri"]).toEqual(["'none'"]);
    expect(csp["frame-src"]).toEqual(["'none'"]);
    expect(csp["frame-ancestors"]).toEqual(["'none'"]);
    expect(csp["form-action"]).toEqual(["'none'"]);
  });

  it("connects only to Tauri IPC, never to remote provider origins", () => {
    const connectSrc = csp["connect-src"] ?? [];
    expect(connectSrc).toContain("ipc:");
    expect(connectSrc).toContain("http://ipc.localhost");

    for (const entry of connectSrc) {
      const isIpcOnly = entry === "'self'" || entry === "ipc:" || entry === "http://ipc.localhost";
      expect(isIpcOnly, `connect-src must not contain remote origin '${entry}'; provider traffic is a separate domain`).toBe(true);
    }
  });

  it("builds the production frontend through the CSP/build gate", () => {
    const outDir = mkdtempSync(join(tmpdir(), "nosvg-csp-build-"));

    try {
      const result = runFrontendBuild({
        ...process.env,
        VITE_APP_NAME: "NoSVG",
        VITE_APP_ENV: "production",
        VITE_APP_DEBUG: "false",
      }, outDir);

      expect(result.error).toBeUndefined();
      expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
      expect(existsSync(join(outDir, "index.html"))).toBe(true);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  }, 15_000);

  it("rejects a secret-looking env variable before emitting any artifact", () => {
    const outDir = mkdtempSync(join(tmpdir(), "nosvg-secret-build-"));

    try {
      const result = runFrontendBuild({
        ...process.env,
        VITE_OPENAI_API_KEY: "sentinel-secret-that-must-never-be-bundled",
      }, outDir);

      expect(result.error).toBeUndefined();
      expect(result.status).not.toBe(0);
      expect(`${result.stdout}\n${result.stderr}`).toContain("VITE_OPENAI_API_KEY");
      expect(readdirSync(outDir)).toHaveLength(0);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});

describe("development CSP", () => {
  it("permits only the local Vite server and its HMR websockets", () => {
    const allowed = new Set(devCsp["connect-src"] ?? []);

    for (const entry of allowed) {
      const isLocalDev = entry === "'self'"
        || entry === "ipc:"
        || entry === "http://ipc.localhost"
        || entry.startsWith("http://localhost:142")
        || entry.startsWith("ws://localhost:142");

      expect(isLocalDev, `devCsp connect-src must not contain '${entry}'`).toBe(true);
    }
  });
});
