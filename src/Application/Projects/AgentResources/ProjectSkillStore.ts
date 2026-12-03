import type { ProjectSkillRecord } from "@/Application/Persistence/Interfaces/ProjectSkillRecord";
import type { ProjectSkillRepository } from "@/Application/Persistence/Interfaces/ProjectSkillRepository";
import type { ProjectSkillResourceInput } from "@/Application/Persistence/Interfaces/ProjectSkillResourceInput";
import type { ProjectSkillResourceRepository } from "@/Application/Persistence/Interfaces/ProjectSkillResourceRepository";

import type { ProjectSkill } from "../Interfaces/ProjectSkill";
import type { ProjectSkillDraft } from "../Interfaces/ProjectSkillDraft";
import type { ProjectSkillSummary } from "../Interfaces/ProjectSkillSummary";
import { AgentResourceError } from "./AgentResourceError";
import { ProjectAgentResourceId } from "./ProjectAgentResourceId";
import { ProjectSkillValidator } from "./ProjectSkillValidator";

export class ProjectSkillStore
{
  private readonly repository: ProjectSkillRepository;
  private readonly resources: ProjectSkillResourceRepository;
  private readonly now: () => string;
  private readonly newId: () => string;

  constructor(repository: ProjectSkillRepository, resources: ProjectSkillResourceRepository, now: () => string, newId: () => string)
  {
    this.repository = repository;
    this.resources = resources;
    this.now = now;
    this.newId = newId;
  }

  async list(projectId: string): Promise<readonly ProjectSkillSummary[]>
  {
    const records = await this.repository.list(projectId);
    const summaries: ProjectSkillSummary[] = [];

    for (const record of records) {
      summaries.push({
        name: record.name,
        description: record.description,
        enabled: record.enabled,
        resourceCount: await this.resources.count(record.id),
      });
    }

    return summaries;
  }

  async listEnabled(projectId: string): Promise<readonly ProjectSkillRecord[]>
  {
    return this.repository.listEnabled(projectId);
  }

  isLibraryEnabled(projectId: string): Promise<boolean>
  {
    return this.repository.isLibraryEnabled(projectId);
  }

  async setLibraryEnabled(projectId: string, enabled: boolean): Promise<boolean>
  {
    await this.repository.setLibraryEnabled(projectId, enabled, this.now());

    return this.repository.isLibraryEnabled(projectId);
  }

  async load(projectId: string, name: string): Promise<ProjectSkill | null>
  {
    const record = await this.repository.get(projectId, name);

    if (record === null) {
      return null;
    }

    const resources = await this.resources.list(record.id);

    return {
      name: record.name,
      description: record.description,
      body: record.bodyMarkdown,
      enabled: record.enabled,
      resources: resources.map((resource) => ({
        path: resource.relativePath,
        contentType: resource.contentType,
        content: resource.content,
      })),
    };
  }

  async save(projectId: string, draft: ProjectSkillDraft): Promise<readonly ProjectSkillSummary[]>
  {
    const issues = ProjectSkillValidator.validateDraft(draft);

    if (ProjectSkillValidator.hasErrors(issues)) {
      throw new AgentResourceError("the skill draft is not valid", issues);
    }

    const existing = draft.previousName === undefined ? null : await this.repository.get(projectId, draft.previousName);

    if (draft.previousName === undefined || draft.previousName !== draft.name) {
      const collision = await this.repository.get(projectId, draft.name);

      if (collision !== null) {
        throw new AgentResourceError(`a skill named "${draft.name}" already exists`, [{ code: "name_conflict", severity: "error" }]);
      }
    }

    const at = this.now();
    const id = existing?.id ?? this.newId();
    const position = existing?.position ?? await this.repository.count(projectId);

    const resources = draft.resources.map((resource, index): ProjectSkillResourceInput => ({
      id: `${id}:resource:${index}`,
      relativePath: resource.path,
      content: resource.content,
      contentType: resource.contentType,
      createdAt: at,
    }));

    await this.repository.save({
      id,
      projectId,
      name: draft.name,
      description: draft.description,
      bodyMarkdown: draft.body,
      enabled: draft.enabled,
      position,
      createdAt: existing?.createdAt ?? at,
      updatedAt: at,
    }, resources);

    return this.list(projectId);
  }

  async delete(projectId: string, name: string): Promise<readonly ProjectSkillSummary[]>
  {
    await this.repository.delete(projectId, name);

    return this.list(projectId);
  }

  async setEnabled(projectId: string, name: string, enabled: boolean): Promise<readonly ProjectSkillSummary[]>
  {
    await this.repository.setEnabled(projectId, name, enabled, this.now());

    return this.list(projectId);
  }

  async duplicate(projectId: string, name: string): Promise<readonly ProjectSkillSummary[]>
  {
    const source = await this.load(projectId, name);

    if (source === null) {
      return this.list(projectId);
    }

    const taken = new Set((await this.repository.list(projectId)).map((record) => record.name));
    const duplicateName = ProjectAgentResourceId.duplicateName(source.name, taken);

    return this.save(projectId, {
      name: duplicateName,
      description: source.description,
      body: source.body,
      enabled: source.enabled,
      resources: source.resources,
    });
  }
}
