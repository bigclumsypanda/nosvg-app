import type { ProjectSkillResourceRecord } from "@/Application/Persistence/Interfaces/ProjectSkillResourceRecord";
import type { ProjectSkillResourceRepository } from "@/Application/Persistence/Interfaces/ProjectSkillResourceRepository";

import type { AgentLibraryStore } from "./AgentLibraryStore";

export class LibrarySkillResourceRepository implements ProjectSkillResourceRepository
{
  private readonly store: AgentLibraryStore;

  constructor(store: AgentLibraryStore)
  {
    this.store = store;
  }

  async list(skillId: string): Promise<readonly ProjectSkillResourceRecord[]>
  {
    await this.store.ready();

    return (this.store.skill(skillId)?.resources ?? []).map((resource) => ({
      id: `${skillId}:${resource.relativePath}`,
      skillId,
      relativePath: resource.relativePath,
      content: resource.content,
      contentType: resource.contentType,
      createdAt: resource.createdAt,
    }));
  }

  async get(skillId: string, relativePath: string): Promise<ProjectSkillResourceRecord | null>
  {
    const resources = await this.list(skillId);

    return resources.find((resource) => resource.relativePath === relativePath) ?? null;
  }

  async count(skillId: string): Promise<number>
  {
    const resources = await this.list(skillId);

    return resources.length;
  }
}
