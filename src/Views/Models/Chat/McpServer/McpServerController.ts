import { McpServerInstructionsBuilder } from "@/Application/McpServer/Models/McpServerInstructionsBuilder";
import { McpServerToolService } from "@/Application/McpServer/Models/McpServerToolService";
import type { ProjectMcpToolExposure } from "@/Application/McpServer/Models/ProjectMcpToolExposure";
import type { McpServerHostRequest } from "@/Application/Ports/Types/McpServerHostRequest";
import type { McpServerPreference } from "@/Application/Preferences/Interfaces/McpServerPreference";

import type { McpServerControllerDependencies } from "../Interfaces/McpServerControllerDependencies";
import type { McpServerControllerSnapshot } from "../Interfaces/McpServerControllerSnapshot";
import { INITIAL_MCP_SERVER_SNAPSHOT } from "./Config/McpServerControllerConfig";
import { McpServerActivityLog } from "./McpServerActivityLog";
import { McpServerCallFollower } from "./McpServerCallFollower";
import { McpServerInstructionsSync } from "./McpServerInstructionsSync";
import { McpServerProjectGateway } from "./McpServerProjectGateway";

export class McpServerController
{
  readonly log = new McpServerActivityLog();
  private readonly dependencies: McpServerControllerDependencies;
  private readonly tools: McpServerToolService;
  private readonly gateway: McpServerProjectGateway;
  private readonly listeners = new Set<() => void>();
  private state: McpServerControllerSnapshot = INITIAL_MCP_SERVER_SNAPSHOT;

  private detachers: (() => void)[] = [];
  private readonly instructionsSync: McpServerInstructionsSync;
  private attachment = 0;

  constructor(dependencies: McpServerControllerDependencies)
  {
    this.dependencies = dependencies;
    this.instructionsSync = new McpServerInstructionsSync(dependencies.host);

    this.gateway = new McpServerProjectGateway({ dependencies, settings: () => this.state.settings, status: () => this.state.status });
    const follower = new McpServerCallFollower(this.log, dependencies.onAgentFocus, () => this.state.modeActive);

    this.tools = new McpServerToolService({
      resolveToolSet: () => dependencies.toolSets.resolve(),
      onEvent: (event, call) => follower.record(event, call),
      isToolEnabled: (name) => !this.disabledTools().has(name),
      projectTools: () => this.gateway.exposure.bindings(),
      projectFiles: () => dependencies.toolSets.projectFiles(),
      ...(dependencies.editLock === undefined ? {} : { editLock: dependencies.editLock }),
    });
  }

  get projectTools(): ProjectMcpToolExposure
  {
    return this.gateway.exposure;
  }

  snapshot(): McpServerControllerSnapshot
  {
    return this.state;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  async initialize(): Promise<void>
  {
    const attachment = ++this.attachment;
    const unlisten = await this.dependencies.host.listenForMcpServerRequests((request) => void this.answer(request));

    if (attachment !== this.attachment) {
      unlisten();

      return;
    }

    this.detachers = [unlisten, this.gateway.watch((projectChanged) => this.onProjectMcpChanged(projectChanged))];

    const [settings, status] = await Promise.all([this.dependencies.preferences.getMcpServer(), this.dependencies.host.getMcpServerStatus()]);
    this.update({ settings, status });

    if (settings.autoStart && status.state === "stopped") {
      await this.start();
    }
  }

  dispose(): void
  {
    this.attachment += 1;

    for (const detach of this.detachers.splice(0)) {
      detach();
    }
  }

  async start(): Promise<void>
  {
    await this.run(async () => {
      const { settings } = this.state;
      const instructions = this.instructions(McpServerProjectGateway.wouldShare(settings));

      try {
        const status = await this.dependencies.host.startMcpServer({ exposure: settings.exposure, port: settings.port, instructions });

        this.instructionsSync.started(instructions);
        this.update({ status });
        this.tools.cancelRevokedProjectCalls();
      } catch (error) {
        this.update({ status: await this.dependencies.host.getMcpServerStatus().catch(() => ({ state: "stopped" as const })) });

        throw error;
      }
    });
  }

  async refreshInstructions(): Promise<void>
  {
    await this.instructionsSync.refresh(this.state.status.state === "running", this.instructions());
  }

  async stop(): Promise<void>
  {
    await this.run(async () => {
      this.update({ status: await this.dependencies.host.stopMcpServer() });
    });
  }

  async updateSettings(patch: Partial<McpServerPreference>): Promise<void>
  {
    const previous = this.state.settings;
    const settings = { ...previous, ...patch };
    this.update({ settings });
    this.tools.cancelRevokedProjectCalls();
    await this.dependencies.preferences.setMcpServer(settings);

    const addressChanged = settings.exposure !== previous.exposure || settings.port !== previous.port;

    if (addressChanged && this.state.status.state === "running") {
      await this.start();

      return;
    }

    await this.refreshInstructions();
  }

  async setToolsEnabled(names: readonly string[], enabled: boolean): Promise<void>
  {
    const disabled = this.disabledTools();

    await this.setDisabledTools(enabled ? [...disabled].filter((name) => !names.includes(name)) : [...disabled, ...names.filter((name) => !disabled.has(name))]);
  }

  async setDisabledTools(names: readonly string[]): Promise<void>
  {
    await this.updateSettings({ disabledTools: [...names].sort() });
  }

  disabledTools(): Set<string>
  {
    return new Set(this.state.settings.disabledTools ?? []);
  }

  setModeActive(modeActive: boolean): void
  {
    this.update({ modeActive });
  }

  private async answer(request: McpServerHostRequest): Promise<void>
  {
    const reply = await this.tools.handle(request);

    if (reply === null) {
      return;
    }

    try {
      await this.dependencies.host.respondToMcpServer(request.requestId, reply);
    } catch (error) {
      console.warn("[nosvg] MCP reply failed", error);
    }
  }

  private instructions(shareProjectServers?: boolean): string
  {
    return McpServerInstructionsBuilder.build(this.dependencies.experiments?.instructions(), this.projectTools.instructions(shareProjectServers));
  }

  private onProjectMcpChanged(projectChanged: boolean): void
  {
    if (projectChanged) {
      this.tools.cancelAllCalls();
    }

    this.update({});
    void this.refreshInstructions();
  }

  private async run(action: () => Promise<void>): Promise<void>
  {
    this.update({ busy: true, error: null });

    try {
      await action();
    } catch (error) {
      this.update({ error: error instanceof Error ? error.message : String(error) });
    } finally {
      this.update({ busy: false });
    }
  }

  private update(patch: Partial<McpServerControllerSnapshot>): void
  {
    this.state = { ...this.state, ...patch };

    for (const listener of this.listeners) {
      listener();
    }
  }
}
