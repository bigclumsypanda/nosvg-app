import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";

import type { AgentRunScope } from "./AgentRunScope";

export interface FrameManagementToolDependencies
{
  readonly scope: AgentRunScope;
  readonly coordinator: () => ProjectTransactionCoordinator | null;
  readonly packFrameIds: () => ReadonlySet<string>;
  readonly switchPack?: (packId: string) => void;
}
