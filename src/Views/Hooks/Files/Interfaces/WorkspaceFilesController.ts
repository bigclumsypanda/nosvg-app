import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { ComposerDraftPart } from "@/Application/Chat/Mentions/Types/ComposerDraftPart";
import type { FilesPagePreference } from "@/Application/Preferences/Interfaces/FilesPagePreference";
import type { PictureTranscoder } from "@/Application/Projects/Files/Interfaces/PictureTranscoder";
import type { WorkspaceFileSink } from "@/Application/Projects/Files/Interfaces/WorkspaceFileSink";
import type { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import type { WorkspaceFileReading } from "@/Application/Projects/Files/Types/WorkspaceFileReading";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import type { WorkspaceFileThumbnailCache } from "@/Views/Models/Files/WorkspaceFileThumbnailCache";

export interface WorkspaceFilesController
{
  readonly service: WorkspaceFileService | null;
  readonly transcoder: PictureTranscoder;
  readonly read: (file: WorkspaceFile, part: number) => Promise<WorkspaceFileReading>;
  readonly thumbnails: WorkspaceFileThumbnailCache | null;
  readonly addDropped: ((paths: readonly string[]) => Promise<void>) | null;
  readonly sink: () => WorkspaceFileSink | null;
  readonly toolDependencies: () => ProjectFileToolDependencies | null;
  readonly registerComposerDraft: (insert: ((parts: readonly ComposerDraftPart[]) => void) | null) => void;
  readonly mention: (file: WorkspaceFile) => void;
  readonly draft: (parts: readonly ComposerDraftPart[]) => void;
  readonly pagePreference: FilesPagePreference;
  readonly changePagePreference: (patch: Partial<FilesPagePreference>) => void;
}
