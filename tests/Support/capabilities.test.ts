import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import JSON5 from "json5";
import { describe, expect, it } from "vitest";

interface RecordValue
{
  readonly [key: string]: unknown;
}

interface PermissionObject extends RecordValue
{
  readonly identifier: string;
}

type PermissionEntry = string | PermissionObject;

interface CapabilityEntry extends RecordValue
{
  readonly identifier: string;
  readonly windows?: readonly unknown[];
  readonly webviews?: readonly unknown[];
  readonly permissions: readonly PermissionEntry[];
}

const CAPABILITIES_DIR = join(process.cwd(), "src-tauri", "capabilities");
const TAURI_CONF = join(process.cwd(), "src-tauri", "tauri.conf.json");
const CAPABILITY_EXTENSIONS = new Set([".json", ".json5"]);

const APPROVED_PERMISSION_IDENTIFIERS: ReadonlySet<string> = new Set([
  "sql:allow-load",
  "sql:allow-select",
  "sql:allow-execute",
  "sql:allow-close",
  "core:event:default",
  "core:window:allow-close",
  // The custom close calls window.destroy() after the autosave flush; that ACL is separate from allow-close.
  "core:window:allow-destroy",
  "core:window:allow-internal-toggle-maximize",
  "core:window:allow-is-maximized",
  "core:window:allow-is-fullscreen",
  "core:window:allow-is-focused",
  "core:window:allow-minimize",
  "core:window:allow-set-fullscreen",
  "core:window:allow-set-maximizable",
  "core:window:allow-set-resizable",
  "core:window:allow-set-size",
  "core:window:allow-show",
  "core:window:allow-start-dragging",
  "core:window:allow-start-resize-dragging",
  "core:window:allow-toggle-maximize",
  "core:webview:allow-set-webview-zoom",
  "http:default",
  "clipboard-manager:allow-read-image",
  "clipboard-manager:allow-read-text",
  "notification:allow-request-permission",
  "notification:allow-is-permission-granted",
  "core:image:allow-rgba",
  "core:image:allow-size",
  "core:resources:allow-close",
  "mcp-bridge:default",
]);

const APPROVED_PROVIDER_HTTP_SCOPE_PATTERNS: ReadonlySet<string> = new Set([
  "https://*/*",
  "http://localhost:*/*",
  "http://127.0.0.1:*/*",
]);

const FORBIDDEN_IDENTIFIER_PREFIXES: readonly string[] = [
  "shell:",
  "process:",
  "opener:",
  "fs:",
  "dialog:",
  "store:",
];

function isRecord(value: unknown): value is RecordValue
{
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseConfigFile(path: string): unknown
{
  return JSON5.parse(readFileSync(path, "utf8"));
}

function capabilityFilesIn(directory: string): string[]
{
  const files: string[] = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...capabilityFilesIn(path));
      continue;
    }

    const extension = entry.name.slice(entry.name.lastIndexOf("."));

    if (CAPABILITY_EXTENSIONS.has(extension)) {
      files.push(path);
    }
  }

  return files.sort();
}

function parseCapability(path: string): CapabilityEntry
{
  const value = parseConfigFile(path);

  if (!isRecord(value) || typeof value.identifier !== "string") {
    throw new Error(`${path} must define a string capability identifier`);
  }

  if (!Array.isArray(value.permissions)) {
    throw new Error(`${path} must define a permissions array`);
  }

  const permissions = value.permissions.map((permission, index): PermissionEntry => {
    if (typeof permission === "string") {
      return permission;
    }

    if (!isRecord(permission) || typeof permission.identifier !== "string") {
      throw new Error(`${path} permission ${index} must define an identifier`);
    }

    return { ...permission, identifier: permission.identifier };
  });

  return { ...value, identifier: value.identifier, permissions };
}

function permissionIdentifier(entry: PermissionEntry): string
{
  return typeof entry === "string" ? entry : entry.identifier;
}

function assertExplicitTargets(file: string, capability: CapabilityEntry): void
{
  const windows = capability.windows ?? [];
  expect(windows.length, `${file} must name at least one window`).toBeGreaterThan(0);

  for (const window of windows) {
    expect(typeof window, `${file} window targets must be strings`).toBe("string");
    expect(!(window as string).includes("*"), `${file} uses wildcard window '${String(window)}'`).toBe(true);
  }

  for (const webview of capability.webviews ?? []) {
    expect(typeof webview, `${file} webview targets must be strings`).toBe("string");
    expect(!(webview as string).includes("*"), `${file} uses wildcard webview '${String(webview)}'`).toBe(true);
  }
}

function assertNoScopedWildcards(value: unknown, location: string, allowProviderHttpScopes = false): void
{
  if (typeof value === "string") {
    const isApprovedProviderScope = APPROVED_PROVIDER_HTTP_SCOPE_PATTERNS.has(value);
    expect(value.includes("*") && (!allowProviderHttpScopes || !isApprovedProviderScope), `${location} contains an unapproved wildcard scope '${value}'`).toBe(false);

    return;
  }

  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertNoScopedWildcards(entry, `${location}[${index}]`, allowProviderHttpScopes));

    return;
  }

  if (!isRecord(value)) {
    return;
  }

  for (const [key, entry] of Object.entries(value)) {
    if (key === "allow" || key === "deny" || key.toLowerCase().includes("scope")) {
      assertNoScopedWildcards(entry, `${location}.${key}`, allowProviderHttpScopes);
    }
  }
}

function parseInlineCapability(value: RecordValue, location: string): CapabilityEntry
{
  if (typeof value.identifier !== "string" || !Array.isArray(value.permissions)) {
    throw new Error(`${location} must define an identifier and permissions array`);
  }

  const permissions = value.permissions.map((permission, index): PermissionEntry => {
    if (typeof permission === "string") {
      return permission;
    }

    if (!isRecord(permission) || typeof permission.identifier !== "string") {
      throw new Error(`${location} permission ${index} must define an identifier`);
    }

    return { ...permission, identifier: permission.identifier };
  });

  return { ...value, identifier: value.identifier, permissions };
}

function configuredCapabilityEntries(config: unknown): readonly unknown[]
{
  if (!isRecord(config)) {
    return [];
  }

  const app = config.app;

  if (!isRecord(app) || !isRecord(app.security)) {
    return [];
  }

  const configured = app.security.capabilities;

  if (configured === undefined || configured === null) {
    return [];
  }

  if (Array.isArray(configured)) {
    return configured;
  }

  return [configured];
}

describe("Tauri capability files (least privilege)", () => {
  const paths = capabilityFilesIn(CAPABILITIES_DIR);

  const capabilities = paths.map((path) => ({
    file: path,
    capability: parseCapability(path),
  }));

  const byIdentifier = new Map(capabilities.map(({ capability, file }) => [capability.identifier, { capability, file }]));
  const config = parseConfigFile(TAURI_CONF);

  function capabilityForReference(reference: string)
  {
    const normalized = reference.replaceAll("\\", "/");
    const filename = normalized.slice(normalized.lastIndexOf("/") + 1);
    const extension = filename.lastIndexOf(".");
    const stem = extension === -1 ? filename : filename.slice(0, extension);

    return byIdentifier.get(reference) ?? byIdentifier.get(filename) ?? byIdentifier.get(stem);
  }

  function allPermissions(): ReadonlySet<string>
  {
    const granted = new Set<string>();

    for (const { capability } of capabilities) {
      for (const entry of capability.permissions) {
        granted.add(permissionIdentifier(entry));
      }
    }

    for (const configured of configuredCapabilityEntries(config)) {
      if (typeof configured === "string") {
        const selected = capabilityForReference(configured);

        if (selected === undefined) {
          throw new Error(`tauri.conf.json references unknown capability '${configured}'`);
        }

        for (const entry of selected.capability.permissions) {
          granted.add(permissionIdentifier(entry));
        }

        continue;
      }

      if (!isRecord(configured)) {
        throw new Error("tauri.conf.json capability entries must be identifiers or inline capabilities");
      }

      const inline = parseInlineCapability(configured, "tauri.conf.json capability");
      assertExplicitTargets("tauri.conf.json inline capability", inline);

      for (const entry of inline.permissions) {
        const identifier = permissionIdentifier(entry);
        granted.add(identifier);
        assertNoScopedWildcards(entry, `tauri.conf.json:${identifier}`, identifier === "http:default");
      }
    }

    return granted;
  }

  it("contains at least one supported capability file", () => {
    expect(paths.length).toBeGreaterThan(0);
  });

  it("grants exactly the deliberately approved permission union", () => {
    const granted = allPermissions();
    expect([...granted].sort()).toEqual([...APPROVED_PERMISSION_IDENTIFIERS].sort());
  });

  it("never grants shell/process/generic-browser permission families", () => {
    for (const { file, capability } of capabilities) {
      for (const entry of capability.permissions) {
        const identifier = permissionIdentifier(entry);
        expect(identifier).not.toContain("*");

        for (const prefix of FORBIDDEN_IDENTIFIER_PREFIXES) {
          expect(!identifier.startsWith(prefix), `${file} grants forbidden permission '${identifier}'`).toBe(true);
        }

        assertNoScopedWildcards(entry, `${file}:${identifier}`, identifier === "http:default");
      }
    }

    for (const configured of configuredCapabilityEntries(config)) {
      if (!isRecord(configured) || !Array.isArray(configured.permissions)) {
        continue;
      }

      const inline = parseInlineCapability(configured, "tauri.conf.json capability");

      for (const entry of inline.permissions) {
        const identifier = permissionIdentifier(entry);
        expect(identifier).not.toContain("*");

        for (const prefix of FORBIDDEN_IDENTIFIER_PREFIXES) {
          expect(!identifier.startsWith(prefix), `tauri.conf.json grants forbidden permission '${identifier}'`).toBe(true);
        }

        assertNoScopedWildcards(entry, `tauri.conf.json:${identifier}`, identifier === "http:default");
      }
    }
  });

  it("scopes every capability to explicit windows without wildcard inheritance", () => {
    for (const { file, capability } of capabilities) {
      assertExplicitTargets(file, capability);
    }
  });

  it("references only windows that exist in tauri.conf.json", () => {
    if (!isRecord(config)) {
      throw new Error("tauri.conf.json must contain an object");
    }

    const app = isRecord(config.app) ? config.app : {};
    const configuredWindows = Array.isArray(app.windows) ? app.windows : [];
    const knownLabels = new Set(configuredWindows.map((window) => isRecord(window) && typeof window.label === "string" ? window.label : "main"));

    for (const { file, capability } of capabilities) {
      for (const window of capability.windows ?? []) {
        expect(knownLabels.has(window as string), `${file} references unknown window '${String(window)}'`).toBe(true);
      }
    }
  });

  it("uses unique capability identifiers and valid configured references", () => {
    const identifiers = capabilities.map(({ capability }) => capability.identifier);
    expect(new Set(identifiers).size).toBe(identifiers.length);

    for (const configured of configuredCapabilityEntries(config)) {
      if (typeof configured === "string") {
        expect(capabilityForReference(configured), `unknown configured capability '${configured}'`).toBeDefined();
      } else if (isRecord(configured)) {
        const inline = parseInlineCapability(configured, "tauri.conf.json capability");
        assertExplicitTargets("tauri.conf.json inline capability", inline);
      }
    }
  });
});
