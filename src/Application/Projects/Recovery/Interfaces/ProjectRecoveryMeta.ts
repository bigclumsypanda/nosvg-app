import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

export interface ProjectRecoveryMeta
{
  readonly schema: 1;
  readonly projectId: ProjectId;
  readonly projectName: string;
  readonly revision: number;
  readonly persistedRevision: number;
  readonly snapshotAt: string;
  readonly canonicalPath: string | null;
  readonly fingerprint?: DocumentFingerprint | null;
}
