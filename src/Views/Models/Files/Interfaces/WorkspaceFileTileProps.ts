import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { WorkspaceFileThumbnail } from "./WorkspaceFileThumbnail";

export interface WorkspaceFileTileProps
{
  readonly file: WorkspaceFile;
  readonly thumbnail: WorkspaceFileThumbnail | undefined;
  readonly selected: boolean;
  readonly onSelect: (file: WorkspaceFile, keys: { readonly toggle: boolean; readonly range: boolean }) => void;
  readonly onOpen: (file: WorkspaceFile) => void;
}
