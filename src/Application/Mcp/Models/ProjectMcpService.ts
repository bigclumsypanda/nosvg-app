import type { ProjectMcpServerRecord } from "@/Application/Persistence/Interfaces/ProjectMcpServerRecord";

import { MCP_MAX_SERVERS_PER_PROJECT } from "../Config/McpConfig";
import type { McpClientPort } from "../Interfaces/McpClientPort";
import type { McpConnectionTestResult } from "../Interfaces/McpConnectionTestResult";
import type { McpServerConfig } from "../Interfaces/McpServerConfig";
import type { McpServerDraft } from "../Interfaces/McpServerDraft";
import type { McpServerIssue } from "../Interfaces/McpServerIssue";
import type { McpServerSaveResult } from "../Interfaces/McpServerSaveResult";
import type { McpServerView } from "../Interfaces/McpServerView";
import type { ProjectMcpService as ProjectMcpServiceContract } from "../Interfaces/ProjectMcpService";
import type { ProjectMcpServiceDependencies } from "../Interfaces/ProjectMcpServiceDependencies";
import { McpErrorSanitizer } from "./McpErrorSanitizer";
import { McpServerValidator } from "./McpServerValidator";
import { McpToolCatalog } from "./McpToolCatalog";
import { McpToolPolicy } from "./McpToolPolicy";
import { McpToolStates } from "./McpToolStates";

export class ProjectMcpService implements ProjectMcpServiceContract
{
  private readonly dependencies: ProjectMcpServiceDependencies;
  private readonly now: () => string;
  private readonly newId: () => string;

  constructor(dependencies: ProjectMcpServiceDependencies)
  {
    this.dependencies = dependencies;
    this.now = dependencies.now ?? (() => new Date().toISOString());
    this.newId = dependencies.newId ?? (() => crypto.randomUUID());
  }

  async list(projectId: string): Promise<readonly McpServerView[]>
  {
    const records = await this.dependencies.repository.list(projectId);

    return Promise.all(records.map((record) => this.toView(record)));
  }

  async save(projectId: string, draft: McpServerDraft): Promise<McpServerSaveResult>
  {
    const existing = await this.findExisting(projectId, draft);
    const id = draft.id ?? existing?.id ?? this.newId();
    const createdAt = existing?.createdAt ?? this.now();
    const validation = McpServerValidator.validate(draft, { id, createdAt, now: this.now() });

    if (!validation.valid || validation.input === null) {
      return { saved: false, view: null, issues: validation.issues };
    }

    const conflicting = await this.dependencies.repository.findByKey(projectId, draft.stableKey.trim());

    if (conflicting !== null && conflicting.id !== id) {
      return { saved: false, view: null, issues: [this.duplicateKeyIssue(id)] };
    }

    if (existing === null) {
      const stored = await this.dependencies.repository.list(projectId);

      if (stored.length >= MCP_MAX_SERVERS_PER_PROJECT) {
        return { saved: false, view: null, issues: [this.limitIssue(id)] };
      }
    }

    await this.dependencies.repository.save({ ...validation.input, projectId });

    const record = await this.dependencies.repository.get(id);

    return record === null ? { saved: false, view: null, issues: validation.issues } : { saved: true, view: await this.toView(record), issues: [] };
  }

  async remove(projectId: string, stableKey: string): Promise<void>
  {
    const record = await this.dependencies.repository.findByKey(projectId, stableKey);

    if (record === null) {
      return;
    }

    await this.dependencies.repository.remove(projectId, record.id);
  }

  async setEnabled(projectId: string, stableKey: string, enabled: boolean): Promise<void>
  {
    const record = await this.dependencies.repository.findByKey(projectId, stableKey);

    if (record === null) {
      return;
    }

    await this.dependencies.repository.save({ ...record, projectId, enabled, updatedAt: this.now() });
  }

  async setToolsEnabled(projectId: string, stableKey: string, toolNames: readonly string[], enabled: boolean): Promise<void>
  {
    const record = await this.dependencies.repository.findByKey(projectId, stableKey);

    if (record === null) {
      return;
    }

    await this.dependencies.repository.save({ ...record, ...McpToolPolicy.withTools(record, toolNames, enabled), projectId, updatedAt: this.now() });
  }

  async testConnection(projectId: string, stableKey: string): Promise<McpConnectionTestResult>
  {
    const record = await this.dependencies.repository.findByKey(projectId, stableKey);

    if (record === null) {
      return this.failure("server-not-found");
    }

    const authToken = await this.resolveToken(record);

    if (record.authMode === "bearer" && authToken === null) {
      return this.failure("auth-failed");
    }

    let client: McpClientPort | null = null;

    try {
      client = await this.dependencies.clientFactory.connect({ config: this.toConfig(record), authToken }, {
        onToolsChanged: () => undefined,
        onError: () => undefined,
        onClosed: () => undefined,
      });

      const tools = await client.listTools();

      const selection = McpToolCatalog.select({
        serverId: record.id,
        stableKey: record.stableKey,
        displayName: record.displayName,
        allowedTools: record.allowedTools,
        deniedTools: record.deniedTools,
        tools,
        usedNames: new Set(),
      });

      return {
        ok: true,
        serverName: client.handshake.serverName,
        serverVersion: client.handshake.serverVersion,
        protocolVersion: client.handshake.protocolVersion,
        toolCount: tools.length,
        registeredToolCount: selection.registrations.length,
        issues: selection.issues,
        tools: McpToolStates.build({ server: record, tools, registered: new Set(selection.registrations.map((registration) => registration.tool.name)), issues: selection.issues }),
        message: null,
      };
    } catch (error) {
      return this.failure(McpErrorSanitizer.message(error, [authToken]));
    } finally {
      if (client !== null) {
        await ProjectMcpService.closeQuietly(client);
      }
    }
  }

  async saveSecret(reference: string, value: string): Promise<void>
  {
    await this.dependencies.secretStore.write(reference, value);
  }

  async removeSecret(reference: string): Promise<void>
  {
    await this.dependencies.secretStore.remove(reference);
  }

  async runtimeServers(projectId: string): Promise<readonly McpServerConfig[]>
  {
    const records = await this.dependencies.repository.list(projectId);

    return records
      .filter((record) => record.enabled)
      .slice(0, MCP_MAX_SERVERS_PER_PROJECT)
      .map((record) => this.toConfig(record));
  }

  private async findExisting(projectId: string, draft: McpServerDraft): Promise<ProjectMcpServerRecord | null>
  {
    if (draft.id !== null) {
      return this.dependencies.repository.get(draft.id);
    }

    return this.dependencies.repository.findByKey(projectId, draft.stableKey.trim());
  }

  private async resolveToken(record: ProjectMcpServerRecord): Promise<string | null>
  {
    if (record.authMode !== "bearer" || record.secretRef === null) {
      return null;
    }

    return this.dependencies.secretStore.read(record.secretRef);
  }

  private async toView(record: ProjectMcpServerRecord): Promise<McpServerView>
  {
    const secretConfigured = record.authMode === "bearer" && record.secretRef !== null ? await this.dependencies.secretStore.has(record.secretRef) : false;

    return { ...record, secretConfigured };
  }

  private toConfig(record: ProjectMcpServerRecord): McpServerConfig
  {
    return {
      id: record.id,
      stableKey: record.stableKey,
      displayName: record.displayName,
      url: record.url,
      transportPolicy: record.transportPolicy,
      authMode: record.authMode,
      secretRef: record.secretRef,
      timeoutMs: record.timeoutMs,
      allowedTools: record.allowedTools,
      deniedTools: record.deniedTools,
    };
  }

  private failure(message: string): McpConnectionTestResult
  {
    return {
      ok: false,
      serverName: null,
      serverVersion: null,
      protocolVersion: null,
      toolCount: 0,
      registeredToolCount: 0,
      issues: [],
      tools: [],
      message,
    };
  }

  private duplicateKeyIssue(serverId: string): McpServerIssue
  {
    return { code: "key-duplicate", serverId, detail: "another server already uses this key" };
  }

  private limitIssue(serverId: string): McpServerIssue
  {
    return {
      code: "server-limit-exceeded",
      serverId,
      detail: `a project may configure at most ${MCP_MAX_SERVERS_PER_PROJECT} remote MCP servers`,
    };
  }

  private static async closeQuietly(client: McpClientPort): Promise<void>
  {
    try {
      await client.close();
    } catch {
    }
  }
}
