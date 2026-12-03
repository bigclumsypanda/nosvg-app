import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export interface WorkspaceFileAddResult
{
  readonly added: readonly WorkspaceFile[];
  readonly rejected: readonly string[];
}
