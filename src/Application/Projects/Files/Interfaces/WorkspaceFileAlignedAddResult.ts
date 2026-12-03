import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export interface WorkspaceFileAlignedAddResult
{
  readonly files: readonly (WorkspaceFile | null)[];
  readonly rejected: readonly string[];
}
