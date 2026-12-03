import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";

export interface McpServerResourceServiceDependencies
{
  readonly projectFiles: () => ProjectFileToolDependencies | null;
  readonly isReadable: () => boolean;
}
