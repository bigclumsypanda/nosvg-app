import type { WorkspaceFileReading } from "@/Application/Projects/Files/Types/WorkspaceFileReading";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { WorkspaceFileThumbnail } from "./WorkspaceFileThumbnail";

export interface WorkspaceFilePreviewDialogProps
{
  readonly file: WorkspaceFile | null;
  readonly thumbnail: WorkspaceFileThumbnail | undefined;
  readonly read: (file: WorkspaceFile, part: number) => Promise<WorkspaceFileReading>;
  readonly canPlace: boolean;
  readonly onClose: () => void;
  readonly onMention: (file: WorkspaceFile) => void;
  readonly onPlace: (file: WorkspaceFile) => void;
  readonly onVectorize?: (file: WorkspaceFile) => void;
  readonly onSaveCopy: (file: WorkspaceFile) => void;
}
