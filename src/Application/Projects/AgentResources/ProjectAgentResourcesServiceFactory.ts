import type { AgentSkillsService } from "@/Application/AgentLibrary/Interfaces/AgentSkillsService";
import type { AgentLibraryStore } from "@/Application/AgentLibrary/Models/AgentLibraryStore";
import { LibraryMcpServerRepository } from "@/Application/AgentLibrary/Models/LibraryMcpServerRepository";
import { LibrarySkillRepository } from "@/Application/AgentLibrary/Models/LibrarySkillRepository";
import { LibrarySkillResourceRepository } from "@/Application/AgentLibrary/Models/LibrarySkillResourceRepository";
import { ProjectLibrarySwitchBoard } from "@/Application/AgentLibrary/Models/ProjectLibrarySwitchBoard";
import type { ProjectMcpServerRepository } from "@/Application/Persistence/Interfaces/ProjectMcpServerRepository";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import { FileProjectInstructionsRepository } from "@/Application/Projects/ProjectFiles/Models/FileProjectInstructionsRepository";

import type { ProjectAgentResourcesService } from "../Interfaces/ProjectAgentResourcesService";
import type { ProjectAgentResourcesServiceOptions } from "../Interfaces/ProjectAgentResourcesServiceOptions";
import { ProjectReferenceLibraryService } from "../References/Models/ProjectReferenceLibraryService";
import { ProjectAgentResourceDiagnosticsBuilder } from "./ProjectAgentResourceDiagnosticsBuilder";
import { ProjectAgentResourceId } from "./ProjectAgentResourceId";
import { ProjectAgentRuntimeResourcesBuilder } from "./ProjectAgentRuntimeResourcesBuilder";
import { ProjectInstructionsStore } from "./ProjectInstructionsStore";
import { ProjectSkillStore } from "./ProjectSkillStore";

export class ProjectAgentResourcesServiceFactory
{
  static create(accessor: ProjectFileAccessor, library: AgentLibraryStore, options: ProjectAgentResourcesServiceOptions = {}): ProjectAgentResourcesService
  {
    const now = options.now ?? (() => new Date().toISOString());
    const settings = new FileProjectInstructionsRepository(accessor);
    const repository = new LibrarySkillRepository(library, new ProjectLibrarySwitchBoard(accessor));
    const resources = new LibrarySkillResourceRepository(library);
    const instructions = new ProjectInstructionsStore(settings, now);
    const skills = ProjectAgentResourcesServiceFactory.skillsService(new ProjectSkillStore(repository, resources, now, options.newId ?? (() => ProjectAgentResourceId.create())));
    const diagnostics = new ProjectAgentResourceDiagnosticsBuilder(instructions, repository);
    const runtimeResources = new ProjectAgentRuntimeResourcesBuilder(instructions, repository, resources, ProjectAgentResourcesServiceFactory.referenceLibrary(accessor, options));

    return {
      ...skills,
      loadInstructions: (projectId) => instructions.load(projectId),
      saveInstructions: (input) => instructions.save(input),
      diagnostics: (projectId) => diagnostics.build(projectId),
      runtimeResources: (projectId) => runtimeResources.build(projectId),
    };
  }

  static librarySkills(library: AgentLibraryStore, options: ProjectAgentResourcesServiceOptions = {}): AgentSkillsService
  {
    const now = options.now ?? (() => new Date().toISOString());
    const newId = options.newId ?? (() => ProjectAgentResourceId.create());

    return ProjectAgentResourcesServiceFactory.skillsService(new ProjectSkillStore(new LibrarySkillRepository(library, null), new LibrarySkillResourceRepository(library), now, newId));
  }

  static referenceLibrary(accessor: ProjectFileAccessor, options: ProjectAgentResourcesServiceOptions = {}): ProjectReferenceLibraryService
  {
    return new ProjectReferenceLibraryService(accessor, {
      now: options.now ?? (() => new Date().toISOString()),
      newId: options.newId ?? (() => ProjectAgentResourceId.create()),
    });
  }

  static mcpRepository(library: AgentLibraryStore, accessor: ProjectFileAccessor | null): ProjectMcpServerRepository
  {
    return new LibraryMcpServerRepository(library, accessor === null ? null : new ProjectLibrarySwitchBoard(accessor));
  }

  private static skillsService(skills: ProjectSkillStore): AgentSkillsService
  {
    return {
      listSkills: (scopeId) => skills.list(scopeId),
      loadSkill: (scopeId, name) => skills.load(scopeId, name),
      saveSkill: (scopeId, draft) => skills.save(scopeId, draft),
      deleteSkill: (scopeId, name) => skills.delete(scopeId, name),
      setSkillEnabled: (scopeId, name, enabled) => skills.setEnabled(scopeId, name, enabled),
      duplicateSkill: (scopeId, name) => skills.duplicate(scopeId, name),
      isSkillsEnabled: (scopeId) => skills.isLibraryEnabled(scopeId),
      setSkillsEnabled: (scopeId, enabled) => skills.setLibraryEnabled(scopeId, enabled),
    };
  }
}
