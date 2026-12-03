import type { ProjectSkillRecord } from "@/Application/Persistence/Interfaces/ProjectSkillRecord";
import type { ProjectSkillRepository } from "@/Application/Persistence/Interfaces/ProjectSkillRepository";
import type { ProjectSkillResourceInput } from "@/Application/Persistence/Interfaces/ProjectSkillResourceInput";
import type { ProjectSkillSaveInput } from "@/Application/Persistence/Interfaces/ProjectSkillSaveInput";
import type { ProjectSkillSnapshot } from "@/Domain/Project/Interfaces/ProjectSkillSnapshot";

import type { AgentLibraryStore } from "./AgentLibraryStore";
import type { ProjectLibrarySwitchBoard } from "./ProjectLibrarySwitchBoard";

export class LibrarySkillRepository implements ProjectSkillRepository
{
  private readonly store: AgentLibraryStore;
  private readonly switches: ProjectLibrarySwitchBoard | null;

  constructor(store: AgentLibraryStore, switches: ProjectLibrarySwitchBoard | null)
  {
    this.store = store;
    this.switches = switches;
  }

  async list(projectId: string): Promise<readonly ProjectSkillRecord[]>
  {
    await this.store.ready();
    this.switches?.assertProject(projectId);

    return this.store.skills.map((skill) => this.toRecord(skill, projectId));
  }

  async listEnabled(projectId: string): Promise<readonly ProjectSkillRecord[]>
  {
    const skills = await this.list(projectId);

    return skills.filter((skill) => skill.enabled);
  }

  async get(projectId: string, name: string): Promise<ProjectSkillRecord | null>
  {
    const skills = await this.list(projectId);

    return skills.find((skill) => skill.name === name) ?? null;
  }

  async getById(id: string): Promise<ProjectSkillRecord | null>
  {
    await this.store.ready();
    const skill = this.store.skill(id);

    return skill === undefined ? null : this.toRecord(skill, "");
  }

  async count(projectId: string): Promise<number>
  {
    const skills = await this.list(projectId);

    return skills.length;
  }

  async save(input: ProjectSkillSaveInput, resources: readonly ProjectSkillResourceInput[]): Promise<void>
  {
    await this.store.ready();
    this.switches?.assertProject(input.projectId);
    const existing = this.store.skill(input.id);
    const libraryEnabled = this.switches === null ? input.enabled : existing?.enabled ?? input.enabled;

    await this.store.putSkill({
      id: input.id,
      name: input.name,
      description: input.description,
      bodyMarkdown: input.bodyMarkdown,
      enabled: libraryEnabled,
      position: input.position,
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
      resources: resources.map((resource) => ({
        relativePath: resource.relativePath,
        content: resource.content,
        contentType: resource.contentType,
        createdAt: resource.createdAt,
      })),
    });

    this.switches?.setSkill(input.id, input.enabled, libraryEnabled, input.name);
  }

  async setEnabled(projectId: string, name: string, enabled: boolean, at: string): Promise<void>
  {
    await this.store.ready();
    this.switches?.assertProject(projectId);
    const skill = this.store.skills.find((candidate) => candidate.name === name);

    if (skill === undefined) {
      return;
    }

    if (this.switches === null) {
      await this.store.putSkill({ ...skill, enabled, updatedAt: at });

      return;
    }

    this.switches.setSkill(skill.id, enabled, skill.enabled, name);
  }

  async delete(projectId: string, name: string): Promise<void>
  {
    await this.store.ready();
    this.switches?.assertProject(projectId);
    const skill = this.store.skills.find((candidate) => candidate.name === name);

    if (skill !== undefined) {
      await this.store.removeSkill(skill.id);
    }
  }

  isLibraryEnabled(projectId: string): Promise<boolean>
  {
    this.switches?.assertProject(projectId);

    return Promise.resolve(this.switches?.skillsEnabled ?? true);
  }

  setLibraryEnabled(projectId: string, enabled: boolean, at: string): Promise<void>
  {
    this.switches?.assertProject(projectId);
    this.switches?.setSkillsEnabled(enabled, at);

    return Promise.resolve();
  }

  private toRecord(skill: ProjectSkillSnapshot, projectId: string): ProjectSkillRecord
  {
    return {
      id: skill.id,
      projectId,
      name: skill.name,
      description: skill.description,
      bodyMarkdown: skill.bodyMarkdown,
      enabled: this.switches === null ? skill.enabled : this.switches.skillEnabled(skill.id, skill.enabled),
      position: skill.position,
      createdAt: skill.createdAt,
      updatedAt: skill.updatedAt,
    };
  }
}
