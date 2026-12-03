import { useMemo } from "react";

import { EditorCommands } from "../../Models/Editor/Commands/EditorCommands";
import type { EditorCommandBus } from "../../Models/Editor/Commands/Interfaces/EditorCommandBus";
import type { EditorCommandBusInput } from "./Interfaces/EditorCommandBusInput";

export function useEditorCommandBus(input: EditorCommandBusInput): EditorCommandBus | null
{
  const { session, canvasHandleRef, leaveEditor, openProjectSettings, navigateDocument, saveAs, exportDocument, toggleFullView } = input;

  return useMemo(() => {
    if (session === null) {
      return null;
    }

    return EditorCommands.create({
      session,
      onNavigateHome: () => leaveEditor(),
      onNavigateProject: () => openProjectSettings(),
      onNavigateDocument: navigateDocument,
      onViewportCommand: (command) => {
        const canvas = canvasHandleRef.current;

        switch (command) {
          case "zoom-in":
            canvas?.zoomIn();

            return;

          case "zoom-out":
            canvas?.zoomOut();

            return;

          case "zoom-reset":
            canvas?.resetCamera();

            return;

          case "fit":
            canvas?.fitPack();
        }
      },
      onSaveAs: saveAs,
      onExport: exportDocument,
      onToggleFullView: toggleFullView,
    });
  }, [canvasHandleRef, exportDocument, leaveEditor, navigateDocument, openProjectSettings, saveAs, session, toggleFullView]);
}
