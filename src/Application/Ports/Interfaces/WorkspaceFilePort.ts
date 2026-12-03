import type { PickedWorkspaceFiles } from "./PickedWorkspaceFiles";
import type { StoredWorkspaceFile } from "./StoredWorkspaceFile";

export interface WorkspaceFilePort
{
  pickWorkspaceFiles(): Promise<PickedWorkspaceFiles | null>;
  importDroppedWorkspaceFiles(paths: readonly string[]): Promise<PickedWorkspaceFiles>;
  importWorkspaceFile(name: string, bytes: Uint8Array): Promise<StoredWorkspaceFile>;
  readWorkspaceFile(sha256: string): Promise<Uint8Array>;
  exportWorkspaceFile(sha256: string, suggestedName: string): Promise<boolean>;
}
