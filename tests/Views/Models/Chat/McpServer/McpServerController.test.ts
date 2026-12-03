import { describe, expect, it } from "vitest";

import { SVG_EDITOR_TOOL_NAMES } from "@/Application/Agents/Config/AgentToolNames";
import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import { AgentRunScopeModel } from "@/Application/Agents/Models/AgentRunScope";
import { ExperimentalAgentFeatures } from "@/Application/Agents/Models/ExperimentalAgentFeatures";
import { AgentToolSetFactory } from "@/Application/Agents/Tools/AgentToolSetFactory";
import { VECTORIZATION_TOOL_NAMES } from "@/Application/Agents/Vectorization/Config/VectorizationToolConfig";
import type { VectorizationToolDependencies } from "@/Application/Agents/Vectorization/Interfaces/VectorizationToolDependencies";
import { TraceSessionStore } from "@/Application/Agents/Vectorization/Models/TraceSessionStore";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import type { McpCallResult } from "@/Application/Mcp/Interfaces/McpCallResult";
import type { McpToolBinding } from "@/Application/Mcp/Interfaces/McpToolBinding";
import type { RemoteMcpManager } from "@/Application/Mcp/Interfaces/RemoteMcpManager";
import {
  MCP_ADD_PROJECT_FILE_TOOL_NAME,
  MCP_EXPORT_TO_PROJECT_TOOL_NAME,
  MCP_EXPORT_TOOL_NAME,
  MCP_PROJECT_CONTEXT_TOOL_NAME,
  MCP_SERVER_NO_PROJECT_MESSAGE,
} from "@/Application/McpServer/Config/McpServerConfig";
import type { McpServerCallResult } from "@/Application/McpServer/Interfaces/McpServerCallResult";
import type { McpServerToolDescriptor } from "@/Application/McpServer/Interfaces/McpServerToolDescriptor";
import { McpProjectFileStoreAdapter } from "@/Application/McpServer/Models/McpProjectFileStoreAdapter";
import type { ExperimentalFeaturesPreference } from "@/Application/Preferences/Interfaces/ExperimentalFeaturesPreference";
import { ExperimentalFeatureGate } from "@/Application/Preferences/Models/ExperimentalFeatureGate";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { WorkspaceFileReader } from "@/Application/Projects/Files/Models/WorkspaceFileReader";
import { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";
import { McpServerToolSetProvider } from "@/Views/Models/Chat/McpServer/McpServerToolSetProvider";
import { ScopedRunContextFactory } from "@/Views/Models/Chat/Runtime/ScopedRunContextFactory";

import { experimentalProbeFeatures } from "@test/Fakes/ExperimentalProbeFeatures";
import { memoryPreferenceRepository } from "@test/Fakes/FakeMcpServerController";
import { PlanningPictureMagnifier } from "@test/Fakes/PlanningPictureMagnifier";

interface Harness
{
  readonly bridge: MockNativeBridge;
  readonly controller: McpServerController;
  readonly coordinator: ProjectTransactionCoordinator;
  readonly frameA: FrameId;
  readonly frameB: FrameId;
  readonly focused: string[];
  readonly setActivePack: (packId: string | null) => void;
}

interface HarnessOptions
{
  readonly experiments?: ExperimentalAgentFeatures;
  readonly projectFiles?: ProjectFileToolDependencies;
  readonly projectMcp?: (projectId: string) => RemoteMcpFake;
  readonly fileLibrary?: boolean;
  readonly vectorization?: VectorizationToolDependencies;
}

async function harness(options: HarnessOptions = {}): Promise<Harness>
{
  const { experiments, projectMcp, fileLibrary } = options;
  const bridge = new MockNativeBridge();
  const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({}));
  const pack = coordinator.state.packs[0];
  const frameA = pack?.frameOrder[0];

  if (pack === undefined || frameA === undefined) {
    throw new Error("expected one pack with one frame");
  }

  const frameB = FrameCrudService.createFrame(coordinator, { packId: pack.id, activeFrameId: frameA }).frameId;

  if (frameB === null) {
    throw new Error("expected a second frame");
  }

  let activePackId: string | null = pack.id;
  const focused: string[] = [];

  const getScopedRunContext = (): ScopedAgentRunContext | null => {
    if (activePackId === null) {
      return null;
    }

    return ScopedRunContextFactory.create({ project: coordinator.state, packId: activePackId, coordinator: () => coordinator });
  };

  let files: WorkspaceFileService | null = null;
  let projectFiles = options.projectFiles;

  if (fileLibrary === true) {
    const commit = (next: typeof coordinator.state, summary: string, scope: string): void => void coordinator.commitMetadata(next, summary, scope);

    files = new WorkspaceFileService({ get: () => coordinator.state, update: commit }, bridge);

    projectFiles = {
      files: () => coordinator.state.files,
      reader: new WorkspaceFileReader(bridge),
      magnifier: new PlanningPictureMagnifier(),
      readBytes: (file) => bridge.readWorkspaceFile(file.sha256),
      placeable: { preparePlaceable: () => Promise.reject(new Error("not placed in this test")) },
      ingest: SvgIngestServiceFactory.create(bridge),
      saveImageFromUrl: () => Promise.reject(new Error("not downloaded in this test")),
    };
  }

  const controller = new McpServerController({
    host: bridge,
    preferences: PreferencesServiceFactory.create(memoryPreferenceRepository()),
    toolSets: new McpServerToolSetProvider({
      renderer: bridge,
      getSession: () => null,
      getSelectedLayerIds: () => [],
      getScopedRunContext,
      ...(experiments === undefined ? {} : { experiments }),
      ...(projectFiles === undefined ? {} : { getProjectFileTools: () => projectFiles }),
      ...(options.vectorization === undefined ? {} : { vectorization: options.vectorization }),
      ...(files === null ? {} : { getProjectFileStore: () => (files === null ? null : new McpProjectFileStoreAdapter(files)) }),
    }),
    onAgentFocus: (signal) => focused.push(signal.frameId),
    ...(experiments === undefined ? {} : { experiments }),
    ...(projectMcp === undefined ? {} : { projectMcp: projectMcp(coordinator.state.id), currentProjectId: () => coordinator.state.id }),
  });

  await controller.initialize();

  return {
    bridge,
    controller,
    coordinator,
    frameA,
    frameB,
    focused,
    setActivePack: (packId) => {
      activePackId = packId;
    },
  };
}

async function request(bridge: MockNativeBridge, body: { readonly kind: "listTools" } | { readonly kind: "callTool"; readonly name: string; readonly arguments: unknown }): Promise<unknown>
{
  const requestId = crypto.randomUUID();
  bridge.emitMcpServerRequest({ ...body, requestId, ...(body.kind === "callTool" ? { clientName: "test-client" } : {}) });

  await expect.poll(() => bridge.mcpServerReplies.has(requestId)).toBe(true);

  const reply = bridge.mcpServerReplies.get(requestId);

  if (reply?.status !== "ok") {
    throw new Error(`request failed: ${JSON.stringify(reply)}`);
  }

  return reply.value;
}

async function call(bridge: MockNativeBridge, name: string, args: unknown): Promise<McpServerCallResult>
{
  return await request(bridge, { kind: "callTool", name, arguments: args }) as McpServerCallResult;
}

function text(result: McpServerCallResult): string
{
  return result.content.map((block) => block.type === "text" ? block.text : "").join("\n");
}

type RemoteMcpFake = Pick<RemoteMcpManager, "snapshot" | "bindings" | "subscribe">;

function docsServer(aborted: string[]): (projectId: string) => RemoteMcpFake
{
  const binding = (toolName: string, call: McpToolBinding["call"]): McpToolBinding => ({
    modelName: `mcp_docs_${toolName}`,
    serverId: "docs",
    serverDisplayName: "Docs",
    toolName,
    description: `${toolName} the docs\u0007`,
    inputSchema: { type: "object", properties: { query: { type: "string" } } },
    readOnly: true,
    call,
  });

  const search = binding("search", (_args, signal) =>
    new Promise<McpCallResult>((_resolve, reject) => {
      signal?.addEventListener("abort", () => {
        aborted.push("search");
        reject(new Error("aborted"));
      });
    }));

  const broken = binding("broken", () => Promise.reject(new Error("401 for Bearer abcdefghijklmnop.qrstuvwxyz")));

  const denied = binding("denied", () =>
    Promise.resolve({
      isError: true,
      content: [{ type: "text" as const, text: "401 Unauthorized: sent Authorization: Bearer abcdefghijklmnop.qrstuvwxyz" }],
      structuredContent: { token: "abcdefghijklmnop.qrstuvwxyz" },
    }));

  const write = binding("write", () => {
    aborted.push("write");

    return Promise.resolve({ isError: false, content: [], structuredContent: null });
  });

  return (projectId) => ({
    snapshot: () => ({
      projectId,
      servers: [{
        serverId: "docs",
        displayName: "Docs",
        status: "connected",
        serverName: null,
        serverVersion: null,
        protocolVersion: null,
        registeredToolCount: 4,
        message: null,
        nextAttemptAt: null,
        tools: [],
      }],
      issues: [],
    }),
    bindings: () => [search, broken, denied, write],
    subscribe: () => () => undefined,
  });
}

const STAR = {
  name: "Star",
  svg: '<g><circle id="star-core" cx="10" cy="10" r="5" fill="#FFD23F"/></g>',
  parameters: [{ id: "star-color", name: "Star", kind: "color", element: "star-core" }],
};

describe("McpServerController", () => {
  it("lists exactly the agent tool set plus the MCP-only tools", async () => {
    const { bridge, coordinator } = await harness();
    const tools = await request(bridge, { kind: "listTools" }) as McpServerToolDescriptor[];
    const context = ScopedRunContextFactory.create({ project: coordinator.state, packId: coordinator.state.packs[0]?.id ?? "", coordinator: () => coordinator });

    if (context === null) {
      throw new Error("expected a pack context");
    }

    const scope = AgentRunScopeModel.capture({ projectId: context.projectId, packId: context.packId, chatId: "chat", projectRevision: 0 });
    const agentTools = AgentToolSetFactory.scoped({ context, scope, renderer: bridge, selection: () => [], resources: null, advertiseReferences: false });

    expect(tools.map((tool) => tool.name)).toEqual([
      MCP_PROJECT_CONTEXT_TOOL_NAME,
      MCP_EXPORT_TOOL_NAME,
      MCP_EXPORT_TO_PROJECT_TOOL_NAME,
      MCP_ADD_PROJECT_FILE_TOOL_NAME,
      ...agentTools.map((tool) => tool.name),
    ]);

    expect(tools.map((tool) => tool.name)).toEqual(expect.arrayContaining([...SVG_EDITOR_TOOL_NAMES]));
    expect(tools.find((tool) => tool.name === "get_layer")?.annotations.readOnlyHint).toBe(true);
    expect(tools.find((tool) => tool.name === "create_layer")?.annotations.readOnlyHint).toBe(false);
  });

  it("lists experiment tools exactly like the agent, and only while the experiment is on", async () => {
    const { experiments, toggle } = experimentalProbeFeatures();
    const { bridge, coordinator } = await harness({ experiments });
    const context = ScopedRunContextFactory.create({ project: coordinator.state, packId: coordinator.state.packs[0]?.id ?? "", coordinator: () => coordinator });

    if (context === null) {
      throw new Error("expected a pack context");
    }

    const scope = AgentRunScopeModel.capture({ projectId: context.projectId, packId: context.packId, chatId: "chat", projectRevision: 0 });

    for (const enabled of [false, true]) {
      toggle(enabled);

      const tools = await request(bridge, { kind: "listTools" }) as McpServerToolDescriptor[];
      const agentTools = AgentToolSetFactory.scoped({ context, scope, renderer: bridge, selection: () => [], resources: null, advertiseReferences: false }, experiments);

      expect(tools.map((tool) => tool.name)).toEqual([
        MCP_PROJECT_CONTEXT_TOOL_NAME,
        MCP_EXPORT_TOOL_NAME,
        MCP_EXPORT_TO_PROJECT_TOOL_NAME,
        MCP_ADD_PROJECT_FILE_TOOL_NAME,
        ...agentTools.map((tool) => tool.name),
      ]);

      expect(tools.some((tool) => tool.name === "trace_probe")).toBe(enabled);
    }

    toggle(false);

    expect(text(await call(bridge, MCP_PROJECT_CONTEXT_TOOL_NAME, { includeGuidelines: false }))).not.toContain("# Probe guidance");
  });

  it("offers the vectorization tools to MCP clients exactly like the agent while the experiment is on", async () => {
    let switches: ExperimentalFeaturesPreference = {};
    const experiments = new ExperimentalAgentFeatures(new ExperimentalFeatureGate(() => switches));
    const bridge = new MockNativeBridge();
    const vectorization: VectorizationToolDependencies = { engine: bridge, sessions: new TraceSessionStore(), ingest: SvgIngestServiceFactory.create(bridge) };
    const { bridge: host, coordinator } = await harness({ experiments, vectorization });
    const context = ScopedRunContextFactory.create({ project: coordinator.state, packId: coordinator.state.packs[0]?.id ?? "", coordinator: () => coordinator });

    if (context === null) {
      throw new Error("expected a pack context");
    }

    const scope = AgentRunScopeModel.capture({ projectId: context.projectId, packId: context.packId, chatId: "chat", projectRevision: 0 });

    for (const enabled of [false, true]) {
      switches = { assistedVectorization: enabled };

      const tools = (await request(host, { kind: "listTools" }) as McpServerToolDescriptor[]).map((tool) => tool.name);

      const agentTools = AgentToolSetFactory.scoped({ context, scope, renderer: host, selection: () => [], resources: null, advertiseReferences: false, vectorization }, experiments).map((tool) =>
        tool.name
      );

      expect(tools.slice(4)).toEqual(agentTools);
      expect(VECTORIZATION_TOOL_NAMES.every((name) => tools.includes(name))).toBe(enabled);
    }

    expect(text(await call(host, MCP_PROJECT_CONTEXT_TOOL_NAME, { includeGuidelines: false }))).toContain("# Outline tracing");
  });

  it("offers the project file tools to MCP clients exactly like the agent", async () => {
    const projectFiles: ProjectFileToolDependencies = {
      files: () => [],
      reader: { read: () => Promise.reject(new Error("no files")), magnify: () => Promise.reject(new Error("no files")) },
      magnifier: new PlanningPictureMagnifier(),
      readBytes: () => Promise.reject(new Error("no files")),
      placeable: { preparePlaceable: () => Promise.reject(new Error("no files")) },
      ingest: SvgIngestServiceFactory.create(new MockNativeBridge()),
      saveImageFromUrl: () => Promise.reject(new Error("no files")),
    };

    const { bridge, coordinator } = await harness({ projectFiles });
    const context = ScopedRunContextFactory.create({ project: coordinator.state, packId: coordinator.state.packs[0]?.id ?? "", coordinator: () => coordinator });

    if (context === null) {
      throw new Error("expected a pack context");
    }

    const scope = AgentRunScopeModel.capture({ projectId: context.projectId, packId: context.packId, chatId: "chat", projectRevision: 0 });
    const tools = await request(bridge, { kind: "listTools" }) as McpServerToolDescriptor[];
    const agentTools = AgentToolSetFactory.scoped({ context, scope, renderer: bridge, selection: () => [], resources: null, advertiseReferences: false, projectFiles });

    expect(tools.map((tool) => tool.name)).toEqual([
      MCP_PROJECT_CONTEXT_TOOL_NAME,
      MCP_EXPORT_TOOL_NAME,
      MCP_EXPORT_TO_PROJECT_TOOL_NAME,
      MCP_ADD_PROJECT_FILE_TOOL_NAME,
      ...agentTools.map((tool) => tool.name),
    ]);

    expect(tools.map((tool) => tool.name)).toEqual(expect.arrayContaining(["list_project_files", "read_project_file", "place_project_file"]));
  });

  it("hands a running server the instructions of the experiments switched on, without a restart", async () => {
    const { experiments, toggle } = experimentalProbeFeatures();
    const { bridge, controller } = await harness({ experiments });

    toggle(true);
    await controller.start();

    expect(bridge.mcpServerInstructions).toContain("# Probe guidance");

    toggle(false);
    await controller.refreshInstructions();

    expect(bridge.mcpServerInstructions).not.toContain("# Probe guidance");

    toggle(true);
    await controller.refreshInstructions();
    await controller.refreshInstructions();

    expect(bridge.mcpServerInstructions).toContain("# Probe guidance");
    expect(bridge.calls.filter((call) => call === "startMcpServer")).toHaveLength(1);
    expect(bridge.calls.filter((call) => call === "setMcpServerInstructions")).toHaveLength(2);
  });

  it("returns the pack context and editing guidelines from get_project_context", async () => {
    const { bridge, frameA, frameB } = await harness();
    const full = text(await call(bridge, MCP_PROJECT_CONTEXT_TOOL_NAME, {}));
    const short = text(await call(bridge, MCP_PROJECT_CONTEXT_TOOL_NAME, { includeGuidelines: false }));

    expect(full).toContain("You are NoSVG");
    expect(full).toContain(frameA);
    expect(short).not.toContain("You are NoSVG");
    expect(short).toContain(frameB);
  });

  it("hides tools the user switched off and refuses their calls", async () => {
    const { bridge, controller, coordinator, frameB } = await harness();
    const revision = coordinator.adapterFor(frameB).engine.revision;

    await controller.setToolsEnabled(["create_layer", "delete_frame"], false);
    await controller.setToolsEnabled(["delete_frame"], true);

    const tools = await request(bridge, { kind: "listTools" }) as McpServerToolDescriptor[];
    const refused = await call(bridge, "create_layer", { ...STAR, frameId: frameB });

    expect(tools.map((tool) => tool.name)).not.toContain("create_layer");
    expect(tools.map((tool) => tool.name)).toContain("delete_frame");
    expect(refused.isError).toBe(true);
    expect(coordinator.adapterFor(frameB).engine.revision).toBe(revision);
  });

  it("exports a frame as clean SVG text and as a PNG image", async () => {
    const { bridge, frameB } = await harness();
    const photo = `data:image/png;base64,${"A".repeat(400)}`;
    await call(bridge, "create_layer", { ...STAR, frameId: frameB });
    await call(bridge, "create_layer", { name: "Photo", svg: `<image id="photo" x="0" y="0" width="10" height="10" href="${photo}"/>`, frameId: frameB });

    const svg = await call(bridge, MCP_EXPORT_TOOL_NAME, { frameId: frameB, format: "svg" });
    const png = await call(bridge, MCP_EXPORT_TOOL_NAME, { frameId: frameB, format: "png", width: 99_999 });
    const ambiguous = await call(bridge, MCP_EXPORT_TOOL_NAME, { format: "svg" });

    expect(svg.isError).toBe(false);
    expect(text(svg)).toContain('id="star-core"');
    expect(text(svg)).not.toContain("data-nosvg");
    expect(text(svg)).toContain(photo);
    expect(png.isError).toBe(false);
    expect(png.content.some((block) => block.type === "image")).toBe(true);
    expect(text(png)).toContain("clamped");
    expect(ambiguous.isError).toBe(true);
  });

  it("runs a mutation on the targeted frame, logs it and follows it only in MCP mode", async () => {
    const { bridge, controller, coordinator, frameB, focused } = await harness();
    const engine = coordinator.adapterFor(frameB).engine;
    const revision = engine.revision;
    const projectRevision = coordinator.revision;

    const first = await call(bridge, "create_layer", { ...STAR, frameId: frameB });

    expect(first.isError).toBe(false);
    expect(engine.revision).toBe(revision + 1);
    expect(coordinator.revision).toBe(projectRevision + 1);
    expect(coordinator.state.frames.find((frame) => frame.id === frameB)?.content.artwork).toContain("star-core");
    expect(focused).toEqual([]);

    controller.setModeActive(true);
    await call(bridge, "create_layer", { ...STAR, name: "Star 2", frame_id: frameB });

    expect(focused).toContain(frameB);

    const entries = controller.log.snapshot();
    expect(entries).toHaveLength(2);
    expect(entries[0]?.clientName).toBe("test-client");
    expect(entries[0]?.activity).toMatchObject({ toolName: "create_layer", kind: "mutation", status: "succeeded" });
    expect(entries[0]?.activity.revision).not.toBeNull();
  });

  it("reports tool failures as MCP tool errors", async () => {
    const { bridge, controller } = await harness();
    const missingFrame = await call(bridge, "create_layer", STAR);
    const unknownTool = await call(bridge, "shell_exec", {});

    expect(missingFrame.isError).toBe(true);
    expect(text(missingFrame)).toContain("frameId is required");
    expect(unknownTool.isError).toBe(true);
    expect(controller.log.snapshot().at(-1)?.activity.status).toBe("failed");
  });

  it("keeps the full catalog but refuses calls when no project is open", async () => {
    const { bridge, setActivePack } = await harness();
    setActivePack(null);

    const tools = await request(bridge, { kind: "listTools" }) as McpServerToolDescriptor[];
    const result = await call(bridge, "get_layer_tree", {});

    expect(tools.map((tool) => tool.name)).toEqual(expect.arrayContaining([MCP_PROJECT_CONTEXT_TOOL_NAME, ...SVG_EDITOR_TOOL_NAMES]));
    expect(result.isError).toBe(true);
    expect(text(result)).toBe(MCP_SERVER_NO_PROJECT_MESSAGE);
  });

  it("starts with the saved settings and restarts when the address changes", async () => {
    const { bridge, controller } = await harness();

    await controller.start();
    expect(controller.snapshot().status).toMatchObject({ state: "running", port: 7430, exposure: "loopback" });

    await controller.updateSettings({ port: 7500, exposure: "network" });
    expect(controller.snapshot().status).toMatchObject({ state: "running", port: 7500, exposure: "network" });
    expect(bridge.calls.filter((name) => name === "startMcpServer")).toHaveLength(2);

    await controller.stop();
    expect(controller.snapshot().status).toEqual({ state: "stopped" });
  });
});

async function resource(bridge: MockNativeBridge, body: { readonly kind: "listResources" } | { readonly kind: "readResource"; readonly uri: string }): Promise<Readonly<Record<string, unknown>>>
{
  const requestId = crypto.randomUUID();
  bridge.emitMcpServerRequest({ ...body, requestId });

  await expect.poll(() => bridge.mcpServerReplies.has(requestId)).toBe(true);

  const reply = bridge.mcpServerReplies.get(requestId);

  if (reply?.status !== "ok") {
    throw new Error(`resource request failed: ${JSON.stringify(reply)}`);
  }

  return reply.value as Readonly<Record<string, unknown>>;
}

const PNG_DATA = `data:image/png;base64,${btoa("\x89PNG\r\n\x1a\nmood")}`;

describe("McpServerController file exchange", () => {
  it("takes a client's file once, names it by id with a resource link, and serves it as a resource", async () => {
    const { bridge, controller, coordinator } = await harness({ fileLibrary: true });
    const revision = coordinator.revision;

    const added = await call(bridge, MCP_ADD_PROJECT_FILE_TOOL_NAME, { name: "mood", data: PNG_DATA });
    const file = coordinator.state.files[0];

    expect(added.isError).toBe(false);
    expect(file?.name).toBe("mood.png");
    expect(coordinator.revision).toBe(revision + 1);
    expect(added.content).toContainEqual({ type: "resource_link", uri: `nosvg://project/files/${file?.id ?? ""}`, name: "mood.png", mimeType: "image/png" });

    const listed = await resource(bridge, { kind: "listResources" });
    const read = await resource(bridge, { kind: "readResource", uri: `nosvg://project/files/${file?.id ?? ""}` });
    const missing = await resource(bridge, { kind: "readResource", uri: "nosvg://project/files/f000000000000" });

    expect(listed["resources"]).toEqual([expect.objectContaining({ name: "mood.png", mimeType: "image/png", size: file?.sizeBytes })]);
    expect(read["contents"]).toEqual([{ uri: `nosvg://project/files/${file?.id ?? ""}`, mimeType: "image/png", blob: PNG_DATA.slice(PNG_DATA.indexOf(",") + 1) }]);
    expect(missing).toHaveProperty("notFound");

    await controller.setToolsEnabled(["read_project_file"], false);

    expect((await resource(bridge, { kind: "listResources" }))["resources"]).toEqual([]);
    expect(await resource(bridge, { kind: "readResource", uri: `nosvg://project/files/${file?.id ?? ""}` })).toHaveProperty("notFound");

    coordinator.undo();

    expect(coordinator.state.files).toEqual([]);
  });

  it("refuses anything but an inline data: URI", async () => {
    const { bridge, coordinator } = await harness({ fileLibrary: true });

    const path = await call(bridge, MCP_ADD_PROJECT_FILE_TOOL_NAME, { name: "secrets.txt", data: "file:///etc/passwd" });
    const link = await call(bridge, MCP_ADD_PROJECT_FILE_TOOL_NAME, { name: "a.png", data: "https://example.com/a.png" });
    const garbled = await call(bridge, MCP_ADD_PROJECT_FILE_TOOL_NAME, { name: "a.png", data: "data:image/png;base64,***" });
    const typeless = await call(bridge, MCP_ADD_PROJECT_FILE_TOOL_NAME, { name: "tool.exe", data: "data:application/octet-stream;base64,TVo=" });

    expect([path, link, garbled, typeless].map((result) => result.isError)).toEqual([true, true, true, true]);
    expect(text(path)).toContain("data: URI");
    expect(coordinator.state.files).toEqual([]);
  });

  it("keeps an export as a project file with a write tool of its own, and links to it instead of returning it", async () => {
    const { bridge, coordinator, frameA } = await harness({ fileLibrary: true });

    const tools = await request(bridge, { kind: "listTools" }) as McpServerToolDescriptor[];
    const saved = await call(bridge, MCP_EXPORT_TO_PROJECT_TOOL_NAME, { frameId: frameA, format: "svg" });
    const file = coordinator.state.files[0];

    expect(saved.isError).toBe(false);
    expect(file?.name).toMatch(/\.svg$/u);
    expect(text(saved)).not.toContain("<svg");
    expect(saved.content).toContainEqual(expect.objectContaining({ type: "resource_link", uri: `nosvg://project/files/${file?.id ?? ""}` }));
    expect(tools.find((tool) => tool.name === MCP_EXPORT_TOOL_NAME)?.annotations.readOnlyHint).toBe(true);
    expect(tools.find((tool) => tool.name === MCP_EXPORT_TO_PROJECT_TOOL_NAME)?.annotations.readOnlyHint).toBe(false);
  });
});

describe("McpServerController cancelling its own tools", () => {
  it("stops a picture download a client gave up on, so the queue moves on and nothing is saved", async () => {
    const started: string[] = [];
    const stopped: string[] = [];

    const projectFiles: ProjectFileToolDependencies = {
      files: () => [],
      reader: { read: () => Promise.reject(new Error("no files")), magnify: () => Promise.reject(new Error("no files")) },
      magnifier: new PlanningPictureMagnifier(),
      readBytes: () => Promise.reject(new Error("no files")),
      placeable: { preparePlaceable: () => Promise.reject(new Error("no files")) },
      ingest: SvgIngestServiceFactory.create(new MockNativeBridge()),
      saveImageFromUrl: (url, _name, download) =>
        new Promise((_resolve, reject) => {
          started.push(url);

          download.signal?.addEventListener("abort", () => {
            stopped.push(url);
            reject(new Error("the call was stopped; nothing was saved"));
          }, { once: true });
        }),
    };

    const { bridge, controller } = await harness({ projectFiles });

    await controller.start();
    bridge.emitMcpServerRequest({ kind: "callTool", requestId: "download", name: "save_image_from_url", arguments: { url: "https://cdn.example.com/slow.png" } });
    await expect.poll(() => started.length).toBe(1);
    bridge.emitMcpServerRequest({ kind: "cancelCall", requestId: "download" });

    await expect.poll(() => bridge.mcpServerReplies.has("download")).toBe(true);
    expect(stopped).toEqual(["https://cdn.example.com/slow.png"]);
    expect((await call(bridge, MCP_PROJECT_CONTEXT_TOOL_NAME, { includeGuidelines: false })).isError).toBe(false);
  });
});

describe("McpServerController as a gateway to project MCP servers", () => {
  it("offers shared project tools under the chat's names, beside the document queue, cancellable and filtered", async () => {
    const aborted: string[] = [];
    const { bridge, controller } = await harness({ projectMcp: docsServer(aborted) });
    const names = async (): Promise<string[]> => (await request(bridge, { kind: "listTools" }) as McpServerToolDescriptor[]).map((tool) => tool.name);

    await controller.start();

    expect(await names()).not.toContain("mcp_docs_search");

    await controller.updateSettings({ shareProjectServers: true });

    const tools = await request(bridge, { kind: "listTools" }) as McpServerToolDescriptor[];

    expect(tools.find((tool) => tool.name === "mcp_docs_search")).toEqual({
      name: "mcp_docs_search",
      description: "[Docs] search the docs",
      inputSchema: { type: "object", properties: { query: { type: "string" } } },
      annotations: { readOnlyHint: true, openWorldHint: true },
    });

    bridge.emitMcpServerRequest({ kind: "callTool", requestId: "slow", name: "mcp_docs_search", arguments: { query: "gradients" } });

    expect((await call(bridge, MCP_PROJECT_CONTEXT_TOOL_NAME, { includeGuidelines: false })).isError).toBe(false);
    expect(bridge.mcpServerReplies.has("slow")).toBe(false);

    bridge.emitMcpServerRequest({ kind: "cancelCall", requestId: "slow" });

    await expect.poll(() => bridge.mcpServerReplies.has("slow")).toBe(true);
    expect(aborted).toEqual(["search"]);
    expect(bridge.mcpServerReplies.get("slow")).toEqual({ status: "ok", value: { content: [{ type: "text", text: "The call was cancelled." }], isError: true } });

    const broken = await call(bridge, "mcp_docs_broken", {});

    expect(broken.isError).toBe(true);
    expect(text(broken)).toContain("Bearer [redacted]");
    expect(text(broken)).toContain("Project → MCP servers");

    const denied = await call(bridge, "mcp_docs_denied", {});

    expect(denied.isError).toBe(true);
    expect(text(denied)).not.toContain("abcdefghijklmnop");
    expect(text(denied)).toContain("Project → MCP servers");
    expect(denied.structuredContent).toBeUndefined();

    await controller.setToolsEnabled(["mcp_docs_broken"], false);

    expect(await names()).not.toContain("mcp_docs_broken");
    expect(text(await call(bridge, "mcp_docs_broken", {}))).toContain("switched off");
  });

  it("never runs a waiting call whose tool was switched off meanwhile", async () => {
    const calls: string[] = [];
    const { bridge, controller } = await harness({ projectMcp: docsServer(calls) });

    await controller.start();
    await controller.updateSettings({ shareProjectServers: true });

    for (const requestId of ["s1", "s2", "s3", "s4"]) {
      bridge.emitMcpServerRequest({ kind: "callTool", requestId, name: "mcp_docs_search", arguments: {} });
    }

    bridge.emitMcpServerRequest({ kind: "callTool", requestId: "waiting", name: "mcp_docs_write", arguments: {} });
    await controller.setToolsEnabled(["mcp_docs_write"], false);

    await expect.poll(() => bridge.mcpServerReplies.has("waiting")).toBe(true);
    expect(bridge.mcpServerReplies.get("waiting")).toMatchObject({ status: "ok", value: { isError: true } });

    for (const requestId of ["s1", "s2", "s3", "s4"]) {
      bridge.emitMcpServerRequest({ kind: "cancelCall", requestId });
    }

    await expect.poll(() => bridge.mcpServerReplies.has("s4")).toBe(true);
    expect(calls.filter((name) => name === "write")).toEqual([]);
  });
});

describe("McpServerController lifecycle", () => {
  it("keeps working after a detach/attach cycle (React StrictMode)", async () => {
    const { bridge, controller } = await harness();

    controller.dispose();
    await controller.initialize();
    controller.setModeActive(true);

    expect(controller.snapshot().modeActive).toBe(true);
    expect(bridge.mcpServerListeners.size).toBe(1);
  });
});
