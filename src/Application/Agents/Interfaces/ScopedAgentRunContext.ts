import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { ScopedAgentRunFrame } from "./ScopedAgentRunFrame";

export interface ScopedAgentRunContext
{
  readonly projectId: string;
  readonly packId: string;
  readonly packName: string;
  readonly projectRevision: number;
  readonly frames: readonly ScopedAgentRunFrame[];
  readonly engineFor: (frameId: string) => TransactionEngine | null;
  readonly coordinator: () => ProjectTransactionCoordinator | null;
}
