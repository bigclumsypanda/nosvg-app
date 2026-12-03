import { describe, expect, it } from "vitest";

import type { McpOpenProject } from "@/Application/McpServer/Interfaces/McpOpenProject";
import type { McpProjectLifecycle } from "@/Application/McpServer/Interfaces/McpProjectLifecycle";
import { McpProjectLifecycleTools } from "@/Application/McpServer/Models/McpProjectLifecycleTools";

function lifecycle(open: McpOpenProject | null, existing: readonly string[] = []): McpProjectLifecycle & { readonly calls: string[] }
{
  const calls: string[] = [];
  let current = open;

  return {
    calls,
    current: () => current,
    recent: () => [],
    admit: (path, purpose) => Promise.resolve({ path: purpose === "save" && !path.endsWith(".nosvg") ? `${path}.nosvg` : path, exists: existing.includes(path) }),
    open: (path) => {
      calls.push(`open ${path}`);
      current = { name: "Opened", path, unsaved: false, status: "saved", savedAt: null };

      return Promise.resolve();
    },
    create: (name) => {
      calls.push(`create ${name}`);

      return Promise.resolve();
    },
    save: () => Promise.resolve(current?.path ?? ""),
    saveAs: (path) => {
      calls.push(`saveAs ${path}`);

      return Promise.resolve(path);
    },
  };
}

const local = { contextKey: "mcp", isCurrent: () => true };

async function call(
  target: McpProjectLifecycle,
  name: string,
  input: Record<string, unknown>,
  context: { readonly contextKey: string; readonly isCurrent: () => boolean; readonly remote?: boolean } = local,
)
{
  const tool = McpProjectLifecycleTools.bind(target).find((candidate) => candidate.name === name);

  if (tool === undefined) {
    throw new Error(`missing ${name}`);
  }

  return tool.handle(input, context);
}

describe("project lifecycle tools", () => {
  it("open a project from no project, but never over unsaved work", async () => {
    const empty = lifecycle(null);

    expect(await call(empty, "open_project", { path: "/home/u/logo.nosvg" })).toMatchObject({ ok: true });
    expect(empty.calls).toEqual(["open /home/u/logo.nosvg"]);

    const fresh = lifecycle({ name: "Draft", path: null, unsaved: true, status: "unsaved", savedAt: null });

    expect(JSON.stringify(await call(fresh, "create_project", { name: "Icons" }))).toContain("could not keep it in the project library");
    expect(fresh.calls).toEqual([]);
  });

  it("save as a new file, replacing an existing one only with overwrite", async () => {
    const draft = lifecycle({ name: "Draft", path: null, unsaved: true, status: "unsaved", savedAt: null }, ["/home/u/taken.nosvg"]);

    expect(JSON.stringify(await call(draft, "save_project", {}))).toContain("no file yet");
    expect(JSON.stringify(await call(draft, "save_project", { path: "/home/u/taken.nosvg" }))).toContain("overwrite: true only when the user asked");
    expect(await call(draft, "save_project", { path: "/home/u/new" })).toMatchObject({ ok: true, data: { path: "/home/u/new.nosvg" } });
    expect(draft.calls).toEqual(["saveAs /home/u/new.nosvg"]);
  });
});
