import { useEffect } from "react";

import type { ProjectMcpActivationInput } from "./Interfaces/ProjectMcpActivationInput";

export function useProjectMcpActivation({ mcpServices, mcpConfiguration, project, libraryRevision, onSnapshot }: ProjectMcpActivationInput): void
{
  useEffect(() => {
    if (project === null || mcpConfiguration === null) {
      void mcpServices.runtime.deactivate();

      return;
    }

    let cancelled = false;
    const projectId = project.id;

    void (async () => {
      const servers = await mcpConfiguration.runtimeServers(projectId);

      if (cancelled) {
        return;
      }

      await mcpServices.runtime.activate(projectId, servers);
    })();

    return () => {
      cancelled = true;
    };
  }, [mcpConfiguration, mcpServices, project, libraryRevision]);

  useEffect(() => () => {
    void mcpServices.runtime.deactivate();
  }, [mcpServices]);

  useEffect(() => mcpServices.runtime.subscribe(onSnapshot), [mcpServices, onSnapshot]);
}
