import type { TFunction } from "i18next";
import { useEffect } from "react";

import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { ProjectFilePort } from "@/Application/Ports/Interfaces/ProjectFilePort";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { FrameDocumentId } from "@/Application/Projects/ProjectFiles/Models/FrameDocumentId";

import type { OpenProjectFileState } from "@/Views/Layouts/Shell/Interfaces/EditorSessionTransition";
import { WorkspaceFrameSessionBuilder } from "@/Views/Models/Editor/Workspace/WorkspaceFrameSessionBuilder";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

export type ProjectBranchFollowupInput = {
  readonly projectFiles: OpenProjectFileService;
  readonly homeService: HomeService;
  readonly bridge: ProjectFilePort;
  readonly scopedChatStore: ScopedChatStore;
  readonly editorSessionRef: React.RefObject<EditorSession | null>;
  readonly switchWorkspaceSession: (session: EditorSession | null) => void;
  readonly setActiveProjectFile: (project: OpenProjectFileState | null) => void;
  readonly t: TFunction;
};

export function useProjectBranchFollowup(input: ProjectBranchFollowupInput): void
{
  const { projectFiles, homeService, bridge, scopedChatStore, editorSessionRef, switchWorkspaceSession, setActiveProjectFile, t } = input;
  const { notify } = useNotifications();

  useEffect(() =>
    projectFiles.subscribe((event) => {
      if (event.type !== "project-branched") {
        return;
      }

      const current = projectFiles.current();

      if (current === null) {
        return;
      }

      const path = projectFiles.canonicalPath();
      setActiveProjectFile({ project: current, path });

      const packIds = current.packs.map((pack) => pack.id as string);

      void scopedChatStore.copyProjectChats({ fromProjectId: event.previousId, toProjectId: event.id, packIds }).catch((error: unknown) => {
        console.warn("[nosvg] branch chat copy failed:", error instanceof Error ? error.message : String(error));
      });

      const liveSession = editorSessionRef.current;

      if (liveSession !== null && current.frames.some((frame) => (frame.id as string) === (liveSession.documentId as string))) {
        try {
          const frameId = FrameDocumentId.toFrameId(liveSession.documentId);
          const next = WorkspaceFrameSessionBuilder.create({ homeService, bridge, frameId });
          switchWorkspaceSession(next);
        } catch (error) {
          console.warn("[nosvg] branch session rebuild failed:", error instanceof Error ? error.message : String(error));
        }
      }

      notify(t("editor:saveAs.branched", { name: current.name }));
    }), [projectFiles, homeService, bridge, scopedChatStore, editorSessionRef, switchWorkspaceSession, setActiveProjectFile, t, notify]);
}
