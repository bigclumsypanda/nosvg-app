import type { OpenedProjectPreparer } from "@/Application/Projects/ProjectFiles/Interfaces/OpenedProjectPreparer";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { ProjectMcpServerSnapshot } from "@/Domain/Project/Interfaces/ProjectMcpServerSnapshot";
import type { ProjectSkillSnapshot } from "@/Domain/Project/Interfaces/ProjectSkillSnapshot";

import type { AgentLibraryStore } from "./AgentLibraryStore";

// Without a persistent library nothing is moved, so a project never loses its entries; moved entries keep their ids.
export class LegacyAgentResourceAdoption implements OpenedProjectPreparer
{
  private readonly store: AgentLibraryStore;

  constructor(store: AgentLibraryStore)
  {
    this.store = store;
  }

  async prepare(project: ProjectFile): Promise<ProjectFile>
  {
    const configuration = project.agentConfiguration;

    if (configuration.skills.length === 0 && configuration.mcpServers.length === 0) {
      return project;
    }

    await this.store.ready();

    if (!this.store.persistent) {
      return project;
    }

    try {
      const skills = { ...configuration.librarySwitches.skills };
      const mcpServers = { ...configuration.librarySwitches.mcpServers };

      for (const skill of configuration.skills) {
        const libraryEnabled = await this.adoptSkill(skill);
        LegacyAgentResourceAdoption.keep(skills, skill.id, skill.enabled, libraryEnabled);
      }

      for (const server of configuration.mcpServers) {
        const libraryEnabled = await this.adoptServer(server);
        LegacyAgentResourceAdoption.keep(mcpServers, server.id, server.enabled, libraryEnabled);
      }

      return {
        ...project,
        agentConfiguration: { ...configuration, skills: [], mcpServers: [], librarySwitches: { skills, mcpServers } },
      };
    } catch {
      return project;
    }
  }

  private async adoptSkill(skill: ProjectSkillSnapshot): Promise<boolean>
  {
    const existing = this.store.skill(skill.id);

    if (existing !== undefined) {
      return existing.enabled;
    }

    const taken = new Set(this.store.skills.map((entry) => entry.name));
    await this.store.putSkill({ ...skill, name: LegacyAgentResourceAdoption.free(skill.name, taken), enabled: false, position: this.store.skills.length });

    return false;
  }

  private async adoptServer(server: ProjectMcpServerSnapshot): Promise<boolean>
  {
    const existing = this.store.mcpServer(server.id);

    if (existing !== undefined) {
      return existing.enabled;
    }

    const taken = new Set(this.store.mcpServers.map((entry) => entry.stableKey));
    await this.store.putMcpServer({ ...server, stableKey: LegacyAgentResourceAdoption.free(server.stableKey, taken), enabled: false });

    return false;
  }

  private static keep(switches: Record<string, boolean>, id: string, enabled: boolean, libraryEnabled: boolean): void
  {
    if (enabled !== libraryEnabled && !(id in switches)) {
      switches[id] = enabled;
    }
  }

  private static free(name: string, taken: ReadonlySet<string>): string
  {
    let candidate = name;

    for (let index = 2; taken.has(candidate); index += 1) {
      candidate = `${name}-${index}`;
    }

    return candidate;
  }
}
