import type { ProjectMcpServerInput } from "@/Application/Persistence/Interfaces/ProjectMcpServerInput";
import type { ProjectMcpServerRecord } from "@/Application/Persistence/Interfaces/ProjectMcpServerRecord";
import type { ProjectMcpServerRepository } from "@/Application/Persistence/Interfaces/ProjectMcpServerRepository";
import type { ProjectMcpServerSnapshot } from "@/Domain/Project/Interfaces/ProjectMcpServerSnapshot";

import type { AgentLibraryStore } from "./AgentLibraryStore";
import type { ProjectLibrarySwitchBoard } from "./ProjectLibrarySwitchBoard";

export class LibraryMcpServerRepository implements ProjectMcpServerRepository
{
  private readonly store: AgentLibraryStore;
  private readonly switches: ProjectLibrarySwitchBoard | null;

  constructor(store: AgentLibraryStore, switches: ProjectLibrarySwitchBoard | null)
  {
    this.store = store;
    this.switches = switches;
  }

  async list(projectId: string): Promise<readonly ProjectMcpServerRecord[]>
  {
    await this.store.ready();
    this.switches?.assertProject(projectId);

    return this.store.mcpServers.map((server) => this.toRecord(server, projectId));
  }

  async get(id: string): Promise<ProjectMcpServerRecord | null>
  {
    await this.store.ready();
    const server = this.store.mcpServer(id);

    return server === undefined ? null : this.toRecord(server, "");
  }

  async findByKey(projectId: string, stableKey: string): Promise<ProjectMcpServerRecord | null>
  {
    const servers = await this.list(projectId);

    return servers.find((server) => server.stableKey === stableKey) ?? null;
  }

  async save(input: ProjectMcpServerInput): Promise<void>
  {
    await this.store.ready();
    this.switches?.assertProject(input.projectId);
    const existing = this.store.mcpServer(input.id);
    const libraryEnabled = this.switches === null ? input.enabled : existing?.enabled ?? input.enabled;

    await this.store.putMcpServer({
      id: input.id,
      stableKey: input.stableKey,
      displayName: input.displayName,
      url: input.url,
      enabled: libraryEnabled,
      transportPolicy: input.transportPolicy,
      authMode: input.authMode,
      secretRef: input.secretRef,
      timeoutMs: input.timeoutMs,
      allowedTools: input.allowedTools,
      deniedTools: [...input.deniedTools],
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    });

    this.switches?.setMcpServer(input.id, input.enabled, libraryEnabled, input.stableKey);
  }

  async remove(projectId: string, id: string): Promise<void>
  {
    await this.store.ready();
    this.switches?.assertProject(projectId);
    await this.store.removeMcpServer(id);
  }

  private toRecord(server: ProjectMcpServerSnapshot, projectId: string): ProjectMcpServerRecord
  {
    return {
      ...server,
      projectId,
      enabled: this.switches === null ? server.enabled : this.switches.mcpServerEnabled(server.id, server.enabled),
    };
  }
}
