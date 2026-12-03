import type { WorkspaceFileKind } from "../Types/WorkspaceFileKind";

export interface WorkspaceFileType
{
  readonly extension: string;
  readonly aliases: readonly string[];
  readonly mediaType: string;
  readonly kind: WorkspaceFileKind;
}
