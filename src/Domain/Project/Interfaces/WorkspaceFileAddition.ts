import type { ProjectFile } from "./ProjectFile";
import type { WorkspaceFile } from "./WorkspaceFile";

export interface WorkspaceFileAddition
{
  readonly project: ProjectFile;
  readonly files: readonly WorkspaceFile[];
}
