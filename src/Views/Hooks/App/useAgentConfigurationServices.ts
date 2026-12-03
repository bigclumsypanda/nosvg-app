import { useEffect, useMemo, useSyncExternalStore } from "react";

import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { McpServices } from "@/Application/Mcp/Interfaces/McpServices";
import { McpServiceFactory } from "@/Application/Mcp/Models/McpServiceFactory";
import { ProjectAgentResourcesServiceFactory } from "@/Application/Projects/AgentResources/ProjectAgentResourcesServiceFactory";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";

import type { AgentConfigurationServices } from "./Interfaces/AgentConfigurationServices";

export function useAgentConfigurationServices(homeService: HomeService, mcpServices: McpServices, projectAccessor: ProjectFileAccessor | null): AgentConfigurationServices
{
  const library = homeService.agentLibrary;
  const libraryRevision = useSyncExternalStore((listener) => library.subscribe(listener), () => library.revision);

  useEffect(() => {
    void library.ready();
  }, [library]);

  const agentResources = useMemo(() => projectAccessor === null ? null : ProjectAgentResourcesServiceFactory.create(projectAccessor, library), [library, projectAccessor]);

  const mcpConfiguration = useMemo(() => {
    if (projectAccessor === null) {
      return null;
    }

    return McpServiceFactory.create({
      repository: ProjectAgentResourcesServiceFactory.mcpRepository(library, projectAccessor),
      clientFactory: mcpServices.clientFactory,
      secretStore: mcpServices.secretStore,
    });
  }, [library, projectAccessor, mcpServices]);

  const referenceLibrary = useMemo(() => projectAccessor === null ? null : ProjectAgentResourcesServiceFactory.referenceLibrary(projectAccessor), [projectAccessor]);
  const librarySkills = useMemo(() => ProjectAgentResourcesServiceFactory.librarySkills(library), [library]);

  const libraryMcp = useMemo(() =>
    McpServiceFactory.create({
      repository: ProjectAgentResourcesServiceFactory.mcpRepository(library, null),
      clientFactory: mcpServices.clientFactory,
      secretStore: mcpServices.secretStore,
    }), [library, mcpServices]);

  return { agentResources, mcpConfiguration, referenceLibrary, librarySkills, libraryMcp, libraryRevision };
}
