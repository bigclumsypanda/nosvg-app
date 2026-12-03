import type { AgentLibraryRepository } from "@/Application/Persistence/Interfaces/AgentLibraryRepository";
import type { ProjectMcpServerSnapshot } from "@/Domain/Project/Interfaces/ProjectMcpServerSnapshot";
import type { ProjectSkillSnapshot } from "@/Domain/Project/Interfaces/ProjectSkillSnapshot";

import { AgentLibraryEntryCodec } from "./AgentLibraryEntryCodec";

export class AgentLibraryStore
{
  private readonly repository: AgentLibraryRepository;
  private readonly listeners = new Set<() => void>();
  private skillEntries: readonly ProjectSkillSnapshot[] = [];
  private serverEntries: readonly ProjectMcpServerSnapshot[] = [];
  private loading: Promise<void> | null = null;
  private stored = false;
  private revisionValue = 0;

  constructor(repository: AgentLibraryRepository)
  {
    this.repository = repository;
  }

  ready(): Promise<void>
  {
    this.loading ??= this.load();

    return this.loading;
  }

  get persistent(): boolean
  {
    return this.stored;
  }

  get revision(): number
  {
    return this.revisionValue;
  }

  get skills(): readonly ProjectSkillSnapshot[]
  {
    return this.skillEntries;
  }

  get mcpServers(): readonly ProjectMcpServerSnapshot[]
  {
    return this.serverEntries;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  skill(id: string): ProjectSkillSnapshot | undefined
  {
    return this.skillEntries.find((skill) => skill.id === id);
  }

  mcpServer(id: string): ProjectMcpServerSnapshot | undefined
  {
    return this.serverEntries.find((server) => server.id === id);
  }

  async putSkill(skill: ProjectSkillSnapshot): Promise<void>
  {
    await this.ready();

    if (this.stored) {
      await this.repository.put({ kind: "skill", id: skill.id, value: AgentLibraryEntryCodec.encodeSkill(skill), updatedAt: skill.updatedAt });
    }

    this.skillEntries = AgentLibraryStore.sortSkills([...this.skillEntries.filter((entry) => entry.id !== skill.id), skill]);
    this.changed();
  }

  async removeSkill(id: string): Promise<void>
  {
    await this.ready();

    if (this.stored) {
      await this.repository.remove("skill", id);
    }

    this.skillEntries = this.skillEntries.filter((entry) => entry.id !== id);
    this.changed();
  }

  async putMcpServer(server: ProjectMcpServerSnapshot): Promise<void>
  {
    await this.ready();

    if (this.stored) {
      await this.repository.put({ kind: "mcp", id: server.id, value: AgentLibraryEntryCodec.encodeMcpServer(server), updatedAt: server.updatedAt });
    }

    this.serverEntries = AgentLibraryStore.sortServers([...this.serverEntries.filter((entry) => entry.id !== server.id), server]);
    this.changed();
  }

  async removeMcpServer(id: string): Promise<void>
  {
    await this.ready();

    if (this.stored) {
      await this.repository.remove("mcp", id);
    }

    this.serverEntries = this.serverEntries.filter((entry) => entry.id !== id);
    this.changed();
  }

  private async load(): Promise<void>
  {
    try {
      const [skills, servers] = await Promise.all([this.repository.list("skill"), this.repository.list("mcp")]);
      this.skillEntries = AgentLibraryStore.sortSkills(skills.map((row) => AgentLibraryEntryCodec.decodeSkill(row.value)).filter((skill) => skill !== null));
      this.serverEntries = AgentLibraryStore.sortServers(servers.map((row) => AgentLibraryEntryCodec.decodeMcpServer(row.value)).filter((server) => server !== null));
      this.stored = true;
    } catch {
      this.stored = false;
    }

    this.changed();
  }

  private changed(): void
  {
    this.revisionValue += 1;

    for (const listener of this.listeners) {
      listener();
    }
  }

  private static sortSkills(skills: readonly ProjectSkillSnapshot[]): readonly ProjectSkillSnapshot[]
  {
    return [...skills].sort((left, right) => left.position - right.position || left.name.localeCompare(right.name, "en"));
  }

  private static sortServers(servers: readonly ProjectMcpServerSnapshot[]): readonly ProjectMcpServerSnapshot[]
  {
    return [...servers].sort((left, right) => left.stableKey.localeCompare(right.stableKey, "en"));
  }
}
