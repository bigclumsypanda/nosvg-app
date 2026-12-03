import type { TFunction } from "i18next";
import { useCallback, useEffect, useRef, useState } from "react";

import { EmptyProjectError } from "@/Application/Documents/Workflow/EmptyProjectError";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";

import { type EditorSessionTransition, type OpenProjectFileState } from "@/Views/Layouts/Shell/Interfaces/EditorSessionTransition";
import type { PendingTransition } from "@/Views/Layouts/Shell/Interfaces/PendingTransition";
import type { Transition } from "@/Views/Layouts/Shell/Interfaces/Transition";
import { EditorSessionClosePolicy } from "@/Views/Layouts/Shell/Models/EditorSessionClosePolicy";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

export function useEditorSessionTransition(homeService: HomeService, t: TFunction, generationStopRef: React.RefObject<(() => Promise<void>) | null>): EditorSessionTransition
{
  const [activeSection, setActiveSection] = useState("home");
  const [activeProjectFile, setActiveProjectFile] = useState<OpenProjectFileState | null>(null);
  const [editorSession, setEditorSession] = useState<EditorSession | null>(null);
  const [pendingTransition, setPendingTransition] = useState<PendingTransition | null>(null);
  const editorSessionRef = useRef<EditorSession | null>(null);
  const pendingTransitionRef = useRef<PendingTransition | null>(null);
  const showEditorRef = useRef<(session: EditorSession) => Promise<boolean>>(() => Promise.resolve(false));
  const { notify } = useNotifications();

  useEffect(() => {
    return () => editorSession?.dispose();
  }, [editorSession]);

  const completeTransition = useCallback((transition: Transition): void => {
    editorSessionRef.current = transition.nextSession;
    pendingTransitionRef.current = null;
    setPendingTransition(null);

    if (transition.projectFile !== undefined) {
      setActiveProjectFile(transition.projectFile);
    }

    setEditorSession(transition.nextSession);
    setActiveSection(transition.section);
  }, []);

  const requestTransition = useCallback((transition: Transition): Promise<boolean> => {
    const currentSession = editorSessionRef.current;

    if (pendingTransitionRef.current !== null) {
      if (transition.nextSession !== currentSession) {
        transition.nextSession?.dispose();
      }

      return Promise.resolve(false);
    }

    // Dirty state is project-level: a frame switch starts clean while the project is dirty; prompt on either.
    const projectDirty = homeService.projectFiles.revision !== homeService.projectFiles.persistedRevision;

    if (
      currentSession !== null
      && currentSession !== transition.nextSession
      && (EditorSessionClosePolicy.needsClose(currentSession) || projectDirty)
    ) {
      return new Promise<boolean>((resolve) => {
        const pending: PendingTransition = { ...transition, resolve };
        pendingTransitionRef.current = pending;
        setPendingTransition(pending);
      });
    }

    completeTransition(transition);

    return Promise.resolve(true);
  }, [completeTransition, homeService]);

  const showProjectFileOpened = useCallback((outcome: OpenProjectFileState): void => {
    void (async () => {
      try {
        const staged = homeService.projectFiles.current();
        const project = staged?.id === outcome.project.id ? staged : outcome.project;
        const firstFrame = project.packs[0]?.frameOrder[0] ?? project.frames[0]?.id;

        if (firstFrame === undefined) {
          void requestTransition({ nextSession: null, section: "editor", projectFile: { project, path: outcome.path } });

          return;
        }

        const session = await homeService.workflows.openProjectFileForFrame(project, firstFrame, outcome.path);
        const current = homeService.projectFiles.current() ?? project;
        void requestTransition({ nextSession: session, section: "editor", projectFile: { project: current, path: outcome.path } });
      } catch (error) {
        if (error instanceof EmptyProjectError) {
          void requestTransition({ nextSession: null, section: "editor", projectFile: outcome });

          return;
        }

        console.warn("[nosvg] open project file failed:", error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ""}` : String(error));
        notify(t("home:dropFailed"), { tone: "error" });
      }
    })();
  }, [homeService, notify, requestTransition, t]);

  const showProjectFileStateless = useCallback((outcome: OpenProjectFileState): void => {
    void requestTransition({ nextSession: null, section: "editor", projectFile: outcome });
  }, [requestTransition]);

  const showEditor = useCallback((session: EditorSession): Promise<boolean> => {
    const project = homeService.projectFiles.current();
    const projectFile = project === null ? null : { project, path: homeService.projectFiles.canonicalPath() };

    return requestTransition({ nextSession: session, section: "editor", projectFile });
  }, [homeService, requestTransition]);

  showEditorRef.current = showEditor;

  const switchWorkspaceSession = useCallback((session: EditorSession | null): void => {
    const currentSession = editorSessionRef.current;

    if (currentSession !== null && currentSession !== session) {
      currentSession.dispose();
    }

    editorSessionRef.current = session;
    pendingTransitionRef.current = null;
    setPendingTransition(null);
    setEditorSession(session);
    setActiveSection("editor");
  }, []);

  const leaveEditor = useCallback((): void => {
    void requestTransition({ nextSession: null, section: "home" });
  }, [requestTransition]);

  const resolvePendingTransition = async (decision: "save" | "discard"): Promise<void> => {
    const transition = pendingTransitionRef.current;
    const currentSession = editorSessionRef.current;

    if (transition === null || currentSession === null) {
      return;
    }

    try {
      const closed = await homeService.workflows.closeDocument(currentSession, decision, generationStopRef.current ?? undefined);

      if (!closed) {
        return;
      }
    } catch (error) {
      console.warn("[nosvg] document close failed", error);
      notify(t("home:dropFailed"), { tone: "error" });

      return;
    }

    completeTransition(transition);
    transition.resolve(true);
  };

  const cancelPendingTransition = (): void => {
    const transition = pendingTransitionRef.current;

    if (transition === null) {
      return;
    }

    if (transition.nextSession !== editorSessionRef.current) {
      transition.nextSession?.dispose();
    }

    pendingTransitionRef.current = null;
    setPendingTransition(null);
    transition.resolve(false);
  };

  return {
    activeSection,
    setActiveSection,
    activeProjectFile,
    setActiveProjectFile,
    editorSession,
    editorSessionRef,
    showEditorRef,
    pendingTransition,
    showEditor,
    switchWorkspaceSession,
    leaveEditor,
    requestTransition,
    showProjectFileOpened,
    showProjectFileStateless,
    resolvePendingTransition,
    cancelPendingTransition,
  };
}
