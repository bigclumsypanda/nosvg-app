import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

import type { ProjectRecoveryMeta } from "../../Projects/Recovery/Interfaces/ProjectRecoveryMeta";
import type { ProjectRecoverySnapshotInput } from "../../Projects/Recovery/Interfaces/ProjectRecoverySnapshotInput";

export interface ProjectRecoveryPort
{
  writeProjectRecovery(input: ProjectRecoverySnapshotInput): Promise<void>;
  openProjectRecovery(projectId: ProjectId): Promise<{ readonly project: ProjectFile; readonly meta: ProjectRecoveryMeta }>;
  listProjectRecovery(): Promise<{ readonly records: readonly ProjectRecoveryMeta[]; readonly diagnostics: readonly string[] }>;
  retireProjectRecovery(projectId: ProjectId, persistedRevision: number): Promise<void>;
  deleteProjectRecovery(projectId: ProjectId): Promise<void>;
  runProjectRecoveryRetention(): Promise<{ readonly removed: number; readonly remaining: number }>;
}
