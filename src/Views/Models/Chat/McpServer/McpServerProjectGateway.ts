import { ProjectMcpToolExposure } from "@/Application/McpServer/Models/ProjectMcpToolExposure";
import type { McpServerPreference } from "@/Application/Preferences/Interfaces/McpServerPreference";

import type { McpServerProjectGatewayInput } from "../Interfaces/McpServerProjectGatewayInput";

export class McpServerProjectGateway
{
  readonly exposure: ProjectMcpToolExposure;
  private readonly input: McpServerProjectGatewayInput;
  private projectId: string | null = null;

  constructor(input: McpServerProjectGatewayInput)
  {
    const { dependencies } = input;

    this.input = input;

    this.exposure = new ProjectMcpToolExposure({
      runtime: dependencies.projectMcp ?? { snapshot: () => ({ projectId: null, servers: [], issues: [] }), bindings: () => [] },
      currentProjectId: () => dependencies.currentProjectId?.() ?? null,
      isShared: () => input.settings().shareProjectServers === true && input.status().state === "running",
    });
  }

  watch(changed: (projectChanged: boolean) => void): () => void
  {
    return this.input.dependencies.projectMcp?.subscribe((snapshot) => {
      const projectChanged = snapshot.projectId !== this.projectId;

      this.projectId = snapshot.projectId;
      changed(projectChanged);
    }) ?? (() => undefined);
  }

  static wouldShare(settings: McpServerPreference): boolean
  {
    return ProjectMcpToolExposure.allowed(settings);
  }
}
