import type { FileDropInput } from "@/Application/Documents/Interfaces/FileDropInput";
import { EmptyProjectError } from "@/Application/Documents/Workflow/EmptyProjectError";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import type { WorkspaceDropInput } from "./Interfaces/WorkspaceDropInput";

export function useWorkspaceDrop(input: WorkspaceDropInput): (inputs: readonly FileDropInput[], position?: Point) => Promise<void>
{
  const { notify } = useNotifications();

  const { activeSection, addChatFiles, addProjectFiles, canvasHandleRef, importDropped, homeService, activeProjectFile, editorSession, showImportSummary, showEditor, showProjectFileStateless, t } =
    input;

  const at = (position: Point | undefined, selector: string): Element | null => {
    if (position === undefined || typeof document.elementFromPoint !== "function") {
      return null;
    }

    return document.elementFromPoint(position.x, position.y)?.closest(selector) ?? null;
  };

  return async (inputs, position) => {
    const paths = inputs.flatMap((dropped) => dropped.path === undefined ? [] : [dropped.path]);

    if (activeSection === "editor" && addProjectFiles !== null && paths.length > 0 && at(position, '[data-file-drop="files"]') !== null) {
      await addProjectFiles(paths);

      return;
    }

    if (activeSection === "editor" && addChatFiles !== null && at(position, '[data-testid="pack-chat-panel"]') !== null) {
      await addChatFiles(inputs);

      return;
    }

    const target = activeSection === "editor" ? "editor" : "workspace";
    const frameTarget = target === "editor" && position !== undefined ? canvasHandleRef.current?.dropTargetAt(position.x, position.y) ?? null : null;

    if (await importDropped(inputs, frameTarget)) {
      return;
    }

    try {
      const outcome = await homeService.workflows.handleDrop({
        inputs,
        target,
        project: activeProjectFile === null ? undefined : { id: activeProjectFile.project.id, name: activeProjectFile.project.name },
        currentSession: editorSession,
      });

      if (outcome.unsupportedNames.length > 0) {
        notify(t("home:dropUnsupported", { names: outcome.unsupportedNames.join(", ") }), { tone: "error" });
      } else if (outcome.queuedNames.length > 0) {
        notify(t("home:dropQueued", { count: outcome.queuedNames.length }));
      }

      showImportSummary(outcome.session);

      if (outcome.session !== null) {
        void showEditor(outcome.session);
      }
    } catch (error) {
      if (error instanceof EmptyProjectError) {
        const droppedPath = inputs[0]?.path;
        const current = homeService.projectFiles.current();

        if (droppedPath !== undefined && current !== null) {
          showProjectFileStateless({ project: current, path: droppedPath });

          return;
        }
      }

      console.warn("[nosvg] drop/open failed", error);
      notify(t("home:dropFailed"), { tone: "error" });
    }
  };
}
