// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { McpServerDraft } from "@/Application/Mcp/Interfaces/McpServerDraft";
import type { McpServerView } from "@/Application/Mcp/Interfaces/McpServerView";
import type { ProjectMcpService } from "@/Application/Mcp/Interfaces/ProjectMcpService";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import { ProjectMcpSection } from "@/Views/Containers/Projects/ProjectMcpSection";
import { I18nInitializer } from "@/Views/Translations";

const VIEW: McpServerView = {
  id: "server-1",
  projectId: "project-1",
  stableKey: "tracker",
  displayName: "Tracker",
  url: "https://mcp.example.com",
  enabled: true,
  transportPolicy: "streamable-http",
  authMode: "none",
  secretRef: null,
  secretConfigured: false,
  timeoutMs: 5_000,
  allowedTools: null,
  deniedTools: [],
  createdAt: "2026-09-15T00:00:00.000Z",
  updatedAt: "2026-09-15T00:00:00.000Z",
};

const RUNTIME: RemoteMcpSnapshot = {
  projectId: "project-1",
  servers: [{
    serverId: "server-1",
    displayName: "Tracker",
    status: "connected",
    serverName: "tracker",
    serverVersion: "2.1.0",
    protocolVersion: "2025-11-25",
    registeredToolCount: 1,
    message: null,
    nextAttemptAt: null,
    tools: [
      { name: "list_tasks", description: "List tasks", enabled: true, registered: true, issue: null },
      { name: "delete_all", description: "Delete every task", enabled: false, registered: false, issue: null },
      { name: "broken", description: "", enabled: true, registered: false, issue: "schema-unsupported" },
    ],
  }],
  issues: [{ code: "schema-unsupported", serverId: "server-1", serverDisplayName: "Tracker", toolName: "broken", detail: "uses $ref" }],
};

function service(toggled: unknown[] = []): ProjectMcpService
{
  const resolved = (): Promise<void> => Promise.resolve();

  return {
    setToolsEnabled: (...args: unknown[]) => {
      toggled.push(args);

      return Promise.resolve();
    },
    list: () => Promise.resolve([VIEW]),
    save: () => Promise.resolve({ saved: false, view: null, issues: [] }),
    remove: resolved,
    setEnabled: resolved,
    testConnection: () =>
      Promise.resolve({
        ok: false,
        serverName: null,
        serverVersion: null,
        protocolVersion: null,
        toolCount: 0,
        registeredToolCount: 0,
        issues: [],
        tools: [],
        message: null,
      }),
    saveSecret: resolved,
    removeSecret: resolved,
    runtimeServers: () => Promise.resolve([]),
  };
}

describe("ProjectMcpSection live status", () => {
  it("lists a connected server's tools with a switch each and switches one on", async () => {
    I18nInitializer.setup("en");
    const toggled: unknown[] = [];

    render(<ProjectMcpSection scopeId="project-1" service={service(toggled)} runtime={RUNTIME} onNotice={() => undefined} onError={() => undefined} />);

    const live = await screen.findByTestId("mcp-live-server-1");

    expect(live.textContent).toContain("Connected");
    expect(live.textContent).toContain("tracker 2.1.0");

    fireEvent.click(screen.getByRole("button", { name: "Show the tools of Tracker" }));

    expect(screen.getByText("1/3")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Turn broken on or off" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("switch", { name: "Turn broken on or off" })).toBeDisabled();
    expect(screen.getByText("This tool's input schema uses constructs NoSVG cannot validate.")).toBeInTheDocument();
    expect(screen.queryByText("Rejected tools")).toBeNull();

    fireEvent.click(screen.getByRole("switch", { name: "Turn delete_all on or off" }));

    await waitFor(() => expect(toggled).toEqual([["project-1", "tracker", ["delete_all"], true]]));
  });

  it("lets a server that is not connected switch its tools off once a test listed them", async () => {
    I18nInitializer.setup("en");
    let stored: McpServerView = VIEW;

    const library: ProjectMcpService = {
      ...service(),
      list: () => Promise.resolve([stored]),
      testConnection: () =>
        Promise.resolve({
          ok: true,
          serverName: "tracker",
          serverVersion: "2.1.0",
          protocolVersion: "2025-11-25",
          toolCount: 2,
          registeredToolCount: 2,
          issues: [],
          tools: [
            { name: "list_tasks", description: "List tasks", enabled: true, registered: true, issue: null },
            { name: "delete_all", description: "Delete every task", enabled: true, registered: true, issue: null },
          ],
          message: null,
        }),
      setToolsEnabled: (_scopeId, _key, names, enabled) => {
        stored = { ...stored, deniedTools: enabled ? [] : [...names] };

        return Promise.resolve();
      },
    };

    render(<ProjectMcpSection scopeId="library" service={library} onNotice={() => undefined} onError={() => undefined} />);

    fireEvent.click(await screen.findByTestId("mcp-tools-load-server-1"));
    fireEvent.click(await screen.findByRole("button", { name: "Show the tools of Tracker" }));
    fireEvent.click(screen.getByRole("switch", { name: "Turn delete_all on or off" }));

    await waitFor(() => expect(screen.getByRole("switch", { name: "Turn delete_all on or off" })).toHaveAttribute("aria-checked", "false"));
    expect(stored.deniedTools).toEqual(["delete_all"]);
    expect(screen.getByText("1/2")).toBeInTheDocument();
  });

  it("does not bring back a tool switched off while the server editor was open", async () => {
    I18nInitializer.setup("en");
    let stored: McpServerView = VIEW;
    const saved: McpServerDraft[] = [];

    const stateful: ProjectMcpService = {
      ...service(),
      list: () => Promise.resolve([stored]),
      setToolsEnabled: (_projectId, _key, names, enabled) => {
        stored = { ...stored, deniedTools: enabled ? [] : [...names] };

        return Promise.resolve();
      },
      save: (_projectId, draft) => {
        saved.push(draft);

        return Promise.resolve({ saved: true, view: stored, issues: [] });
      },
    };

    render(<ProjectMcpSection scopeId="project-1" service={stateful} runtime={RUNTIME} onNotice={() => undefined} onError={() => undefined} />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit server" }));
    fireEvent.click(screen.getByRole("button", { name: "Show the tools of Tracker" }));
    fireEvent.click(screen.getByRole("switch", { name: "Turn list_tasks on or off" }));
    await waitFor(() => expect(stored.deniedTools).toEqual(["list_tasks"]));
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Tracker 2" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply server" }));

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({ displayName: "Tracker 2", deniedTools: ["list_tasks"], allowedTools: null });
  });

  it("shows when a dropped server tries again and reconnects it on request", async () => {
    I18nInitializer.setup("en");
    const reconnected: string[] = [];
    const server = { ...RUNTIME.servers[0]!, status: "reconnecting" as const, message: "provider network request failed", nextAttemptAt: Date.now() + 8_000 };

    const section = (runtime: RemoteMcpSnapshot) => (
      <ProjectMcpSection
        scopeId="project-1"
        service={service()}
        runtime={runtime}
        onReconnect={(serverId) => reconnected.push(serverId)}
        onNotice={() => undefined}
        onError={() => undefined}
      />
    );

    const { rerender } = render(section({ ...RUNTIME, servers: [server] }));
    const live = await screen.findByTestId("mcp-live-server-1");

    expect(live.textContent).toContain("Reconnecting… · 1 tools registered · next attempt in 8 s");

    fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));

    expect(reconnected).toEqual(["server-1"]);

    fireEvent.click(screen.getByRole("button", { name: "Test connection" }));
    expect(await screen.findByText("Connection failed")).toBeInTheDocument();

    rerender(section(RUNTIME));

    await waitFor(() => expect(screen.queryByText("Connection failed")).toBeNull());
  });
});
