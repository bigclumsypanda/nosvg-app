import type { FilesPagePreference } from "@/Application/Preferences/Interfaces/FilesPagePreference";
import type { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import type { WorkspaceFileReading } from "@/Application/Projects/Files/Types/WorkspaceFileReading";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { WorkspaceFileThumbnailCache } from "../WorkspaceFileThumbnailCache";

export interface WorkspaceFilesPanelProps
{
  readonly files: readonly WorkspaceFile[];
  readonly service: WorkspaceFileService;
  readonly read: (file: WorkspaceFile, part: number) => Promise<WorkspaceFileReading>;
  readonly thumbnails: WorkspaceFileThumbnailCache;
  readonly canPlace: boolean;
  readonly onPlace: (file: WorkspaceFile) => void;
  readonly onMention: (file: WorkspaceFile) => void;
  readonly onVectorize?: (file: WorkspaceFile) => void;
  readonly bindUndo: (files: readonly WorkspaceFile[]) => () => void;
  readonly preference: FilesPagePreference;
  readonly onPreferenceChange: (patch: Partial<FilesPagePreference>) => void;
}
