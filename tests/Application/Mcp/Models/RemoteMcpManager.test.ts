import { afterEach, describe, expect, it, vi } from "vitest";

import type { McpServerConfig } from "@/Application/Mcp/Interfaces/McpServerConfig";
import type { McpToolDescriptor } from "@/Application/Mcp/Interfaces/McpToolDescriptor";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import { RemoteMcpManager } from "@/Application/Mcp/Models/RemoteMcpManager";

import { FakeMcpClientFactory } from "@test/Fakes/FakeMcpClientFactory";
import { FakeMcpSecretStore } from "@test/Fakes/FakeMcpSecretStore";

const TOOL: McpToolDescriptor = { name: "list_tasks", description: "List tasks", inputSchema: { type: "object" }, readOnly: null };

function config(overrides: Partial<McpServerConfig> = {}): McpServerConfig
{
  return FakeMcpClientFactory.serverConfig(overrides);
}

describe("RemoteMcpManager", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("connects enabled servers and binds namespaced tools", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });

    const snapshot = await manager.activate("project-1", [config()]);

    expect(snapshot.projectId).toBe("project-1");
    expect(snapshot.servers[0]).toMatchObject({ status: "connected", serverName: "fake", registeredToolCount: 1 });
    expect(manager.bindings().map((binding) => binding.modelName)).toEqual(["mcp_server_list_tasks"]);
  });

  it("marks a bearer server failed when its secret is missing", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });

    const snapshot = await manager.activate("project-1", [config({ authMode: "bearer", secretRef: "token" })]);

    expect(snapshot.servers[0]?.status).toBe("error");
    expect(snapshot.servers[0]?.message).toBe("auth-failed");
    expect(factory.connections).toBe(0);
    expect(manager.bindings()).toEqual([]);
  });

  it("routes a tool call back to the owning client", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });
    await manager.activate("project-1", [config()]);

    const binding = manager.bindings()[0]!;
    const result = await binding.call({ query: "x" }, undefined);

    expect(result.content).toEqual([{ type: "text", text: "ok" }]);
    expect(factory.clients[0]?.calls).toEqual([{ name: "list_tasks", args: { query: "x" }, signal: undefined }]);
  });

  it("closes the previous project's clients on switch", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });
    await manager.activate("project-1", [config()]);

    await manager.activate("project-2", [config()]);

    expect(factory.clients[0]?.closed).toBe(true);
    expect(manager.snapshot().projectId).toBe("project-2");
  });

  it("rebuilds bindings when the server advertises a tool-list change", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });
    await manager.activate("project-1", [config()]);

    factory.handlers[0]?.onToolsChanged([TOOL, { ...TOOL, name: "create_task" }]);

    expect(manager.bindings().map((binding) => binding.toolName)).toEqual(["list_tasks", "create_task"]);
  });

  it("keeps the same tool name namespaced apart across servers", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);

    factory.toolSets = [[TOOL], [TOOL]];

    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });

    const snapshot = await manager.activate("project-1", [
      config({ id: "server-a", stableKey: "alpha" }),
      config({ id: "server-b", stableKey: "beta" }),
    ]);

    expect(manager.bindings().map((binding) => binding.modelName)).toEqual([
      "mcp_alpha_list_tasks",
      "mcp_beta_list_tasks",
    ]);

    expect(snapshot.issues).toEqual([]);
  });

  it("publishes snapshots to subscribers on connect and project switch", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });
    const snapshots: RemoteMcpSnapshot[] = [];
    const unsubscribe = manager.subscribe((snapshot) => snapshots.push(snapshot));

    await manager.activate("project-1", [config()]);
    await manager.activate("project-2", [config()]);
    unsubscribe();

    expect(snapshots.at(-1)?.projectId).toBe("project-2");
    expect(snapshots.length).toBeGreaterThanOrEqual(2);
  });

  it("reports a failed connection without throwing", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    factory.failure = new Error("Bearer sk-secret was rejected");
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });

    const snapshot = await manager.activate("project-1", [config()]);

    expect(snapshot.servers[0]?.status).toBe("reconnecting");
    expect(snapshot.servers[0]?.message).not.toContain("sk-secret");
    await manager.deactivate();
  });

  it("keeps the clients when the same project changes, reconnecting only a server whose connection changed", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });

    await manager.activate("project-1", [config()]);
    await manager.activate("project-1", [config()]);
    const switchedOff = await manager.activate("project-1", [config({ deniedTools: ["list_tasks"] })]);

    expect(factory.connections).toBe(1);
    expect(manager.bindings()).toEqual([]);
    expect(switchedOff.servers[0]?.tools).toEqual([{ name: "list_tasks", description: "List tasks", enabled: false, registered: false, issue: null }]);

    await manager.activate("project-1", [config({ url: "https://other.example.com" })]);

    expect(factory.connections).toBe(2);
    expect(factory.clients[0]?.closed).toBe(true);
    expect(manager.bindings().map((binding) => binding.toolName)).toEqual(["list_tasks"]);
  });

  it("connects a server again after a connection error", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    factory.failure = new Error("offline");
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });

    await manager.activate("project-1", [config()]);
    factory.failure = null;

    const snapshot = await manager.reconnect("server-1");

    expect(snapshot.servers[0]?.status).toBe("connected");
    expect(manager.bindings()).toHaveLength(1);
  });

  it("sends pictures from, and keeps result files in, the project the tools belong to; the model gets a PNG", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });
    const kept: { projectId: string; names: string[] }[] = [];

    manager.useProject((projectId) => ({
      images: { image: () => Promise.resolve({ bytes: new Uint8Array([1, 2, 3]), mediaType: "image/png" }) },
      files: {
        keep: (files) => {
          kept.push({ projectId, names: files.map((file) => file.name) });

          return Promise.resolve({ files: [{ id: "f0123456789ab", name: "list_tasks.webp", mediaType: "image/webp" }], problems: [] });
        },
      },
      pictures: { toPng: () => Promise.resolve(new Uint8Array([7, 7, 7])) },
    }));

    await manager.activate("project-1", [config()]);
    factory.clients[0]!.result = { isError: false, content: [{ type: "image", mimeType: "image/webp", dataBase64: "UklGRg==" }], structuredContent: null };

    const result = await manager.bindings()[0]!.call({ image: "nosvg-image:file/f0123456789ab", note: "nosvg-image is a prefix only at the start" });

    expect(factory.clients[0]?.calls[0]?.args).toEqual({ image: "data:image/png;base64,AQID", note: "nosvg-image is a prefix only at the start" });
    expect(kept).toEqual([{ projectId: "project-1", names: ["list_tasks.webp"] }]);
    expect(result.kept?.files.map((file) => file.id)).toEqual(["f0123456789ab"]);
    expect(result.content).toEqual([{ type: "image", mimeType: "image/png", dataBase64: "BwcH" }]);
  });

  it("withdraws a switched-off tool at once, while another server is still connecting", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });
    const serverA = config({ id: "server-a", stableKey: "alpha" });
    const serverB = config({ id: "server-b", stableKey: "beta", url: "https://b.example.com" });
    let release = (): void => undefined;

    await manager.activate("project-1", [serverA]);
    const offeredBefore = manager.bindings()[0]!;

    factory.hold = new Promise((resolve) => {
      release = resolve;
    });

    const adding = manager.activate("project-1", [serverA, serverB]);
    void manager.activate("project-1", [{ ...serverA, deniedTools: ["list_tasks"] }, serverB]);

    expect(manager.bindings()).toEqual([]);
    await expect(offeredBefore.call({})).rejects.toThrow("no longer offered");

    release();
    await adding;
    await manager.activate("project-1", [{ ...serverA, deniedTools: ["list_tasks"] }, serverB]);

    expect(manager.bindings().map((binding) => binding.modelName)).toEqual(["mcp_beta_list_tasks"]);
  });

  it("connects nothing for a project closed while its activation waited in line", async () => {
    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });
    let release = (): void => undefined;

    factory.hold = new Promise((resolve) => {
      release = resolve;
    });

    const first = manager.activate("project-1", [config()]);

    await new Promise((resolve) => setTimeout(resolve, 0));

    const queued = manager.activate("project-1", [config({ displayName: "Renamed" })]);

    await manager.deactivate();
    release();
    await Promise.all([first, queued]);

    expect(manager.snapshot()).toEqual({ projectId: null, servers: [], issues: [] });
    expect(manager.bindings()).toEqual([]);
    expect(factory.clients.every((client) => client.closed)).toBe(true);
    expect(factory.connections).toBe(1);
  });

  it("says why a tool cannot be used even while it is switched off", async () => {
    const broken: McpToolDescriptor = { ...TOOL, name: "broken", inputSchema: { type: "object", $defs: {} } };
    const factory = new FakeMcpClientFactory([TOOL, broken]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });

    const snapshot = await manager.activate("project-1", [config({ deniedTools: ["broken"] })]);

    expect(snapshot.servers[0]?.tools.find((tool) => tool.name === "broken")).toMatchObject({ enabled: false, registered: false, issue: "schema-unsupported" });
  });

  it("reconnects a dropped server on its own with growing pauses, offering its tools meanwhile", async () => {
    vi.useFakeTimers();

    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });

    await manager.activate("project-1", [config()]);

    factory.handlers[0]?.onError(new Error("SSE stream disconnected"));
    await vi.advanceTimersByTimeAsync(0);
    expect(manager.snapshot().servers[0]?.status).toBe("connected");

    factory.clients[0]!.failure = new Error("provider network request failed");
    factory.failure = new Error("provider network request failed");
    factory.handlers[0]?.onError(new Error("Failed to reconnect SSE stream: provider network request failed"));
    await vi.advanceTimersByTimeAsync(0);

    expect(manager.snapshot().servers[0]).toMatchObject({ status: "reconnecting", registeredToolCount: 1, nextAttemptAt: Date.now() + 1_000 });
    expect(manager.bindings().map((binding) => binding.toolName)).toEqual(["list_tasks"]);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(factory.connections).toBe(2);
    expect(manager.snapshot().servers[0]?.nextAttemptAt).toBe(Date.now() + 2_000);

    factory.failure = null;
    await vi.advanceTimersByTimeAsync(2_000);

    expect(manager.snapshot().servers[0]).toMatchObject({ status: "connected", nextAttemptAt: null, registeredToolCount: 1 });
    expect(factory.clients[0]?.closed).toBe(true);

    await manager.bindings()[0]!.call({}, undefined);
    expect(factory.clients[1]?.calls).toHaveLength(1);
  });

  it("reconnects a dropped server at once for a call of its tool and for a new turn", async () => {
    vi.useFakeTimers();

    const factory = new FakeMcpClientFactory([TOOL]);
    const manager = new RemoteMcpManager({ clientFactory: factory, secretStore: new FakeMcpSecretStore() });

    await manager.activate("project-1", [config()]);
    factory.clients[0]!.failure = new Error("offline");
    factory.handlers[0]?.onError(new Error("offline"));
    await vi.advanceTimersByTimeAsync(0);

    const result = await manager.bindings()[0]!.call({ query: "x" }, undefined);

    expect(result.content).toEqual([{ type: "text", text: "ok" }]);
    expect(factory.clients[1]?.calls).toHaveLength(1);

    factory.clients[1]!.failure = new Error("offline");
    factory.handlers[1]?.onClosed();
    await manager.recover("project-1");

    expect(factory.connections).toBe(3);
    expect(manager.snapshot().servers[0]?.status).toBe("connected");
  });
});
