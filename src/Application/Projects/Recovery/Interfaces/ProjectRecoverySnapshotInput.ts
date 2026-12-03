import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export interface ProjectRecoverySnapshotInput
{
  readonly project: ProjectFile;
  readonly revision: number;
  readonly persistedRevision: number;
  readonly canonicalPath: string | null;
}
