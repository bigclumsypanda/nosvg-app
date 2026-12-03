import type { ReactNode } from "react";

import { WorkspaceFileRemovalUndo } from "@/Application/Projects/Files/Models/WorkspaceFileRemovalUndo";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFilesPanel } from "@/Views/Containers/Files/WorkspaceFilesPanel";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import type { FilesPageInput } from "./Interfaces/FilesPageInput";

export function useFilesPage({ workspaceFiles, project, activeFrameId, importFile, showCanvas, projectFiles, onVectorize }: FilesPageInput): ReactNode
{
  const { notify } = useNotifications();
  const { service, thumbnails } = workspaceFiles;

  if (project === null || service === null || thumbnails === null) {
    return null;
  }

  const place = (file: WorkspaceFile): void => {
    if (activeFrameId === null) {
      return;
    }

    service.read(file).then(async (bytes) => {
      showCanvas();
      await importFile(activeFrameId, new File([bytes.slice()], file.name, { type: file.mediaType }), null);
    }, (error: unknown) => notify(error instanceof Error ? error.message : String(error), { tone: "error" }));
  };

  const mention = (file: WorkspaceFile): void => {
    showCanvas();
    workspaceFiles.mention(file);
  };

  const bindUndo = (removed: readonly WorkspaceFile[]): () => void => WorkspaceFileRemovalUndo.bind(() => projectFiles.coordinator(), service, removed);

  return (
    <WorkspaceFilesPanel
      canPlace={activeFrameId !== null}
      files={project.files}
      read={workspaceFiles.read}
      service={service}
      thumbnails={thumbnails}
      onMention={mention}
      onPlace={place}
      {...(onVectorize === undefined ? {} : { onVectorize })}
      bindUndo={bindUndo}
      preference={workspaceFiles.pagePreference}
      onPreferenceChange={workspaceFiles.changePagePreference}
    />
  );
}
