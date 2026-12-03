import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export interface WorkspaceFileRenameDialogProps
{
  readonly file: WorkspaceFile | null;
  readonly onClose: () => void;
  readonly onRename: (id: string, name: string) => string | null;
}
