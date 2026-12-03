import { useEffect, useRef } from "react";

import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { ProjectFilePort } from "@/Application/Ports/Interfaces/ProjectFilePort";
import { FrameDocumentId } from "@/Application/Projects/ProjectFiles/Models/FrameDocumentId";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import { WorkspaceFrameSessionBuilder } from "@/Views/Models/Editor/Workspace/WorkspaceFrameSessionBuilder";

import type { PackWorkspaceState } from "./usePackWorkspace";

export type WorkspaceSessionSync = {
  readonly activeSection: string;
  readonly workspace: PackWorkspaceState;
  readonly editorSessionRef: React.RefObject<EditorSession | null>;
  readonly switchWorkspaceSession: (session: EditorSession | null) => void;
  readonly homeService: HomeService;
  readonly bridge: ProjectFilePort;
};

export function useWorkspaceSessionSync({ activeSection, workspace, editorSessionRef, switchWorkspaceSession, homeService, bridge }: WorkspaceSessionSync): void
{
  const prevSyncRef = useRef<{ readonly session: EditorSession | null; readonly frameId: FrameId | null }>({ session: null, frameId: null });

  useEffect(() => {
    if (activeSection !== "editor") {
      return;
    }

    const project = workspace.project;

    if (project === null) {
      return;
    }

    const activeFrameId = workspace.selection.activeFrameId;
    const liveSession = editorSessionRef.current;
    const prev = prevSyncRef.current;

    if (liveSession !== prev.session) {
      prevSyncRef.current = { session: liveSession, frameId: activeFrameId };

      if (liveSession !== null && project.frames.some((frame) => (frame.id as string) === (liveSession.documentId as string))) {
        const delivered = FrameDocumentId.toFrameId(liveSession.documentId);

        if (delivered !== activeFrameId) {
          workspace.selectFrame(delivered);
        }
      }

      return;
    }

    if (activeFrameId === prev.frameId) {
      return;
    }

    prevSyncRef.current = { session: liveSession, frameId: activeFrameId };

    if (activeFrameId === null) {
      if (liveSession !== null) {
        switchWorkspaceSession(null);
      }

      return;
    }

    if ((liveSession?.documentId as string | undefined) === (activeFrameId as string)) {
      return;
    }

    const frame = project.frames.find((candidate) => candidate.id === activeFrameId);

    if (frame === undefined) {
      return;
    }

    try {
      const next = WorkspaceFrameSessionBuilder.create({
        homeService,
        bridge,
        frameId: activeFrameId,
        inheritProjectDirty: true,
      });

      switchWorkspaceSession(next);
    } catch (error) {
      console.warn("[nosvg] workspace frame switch failed", error);
    }
  });
}
