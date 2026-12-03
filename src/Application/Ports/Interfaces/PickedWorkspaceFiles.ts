import type { StoredWorkspaceFile } from "./StoredWorkspaceFile";

export interface PickedWorkspaceFiles
{
  readonly files: readonly StoredWorkspaceFile[];
  readonly rejected: readonly string[];
}
