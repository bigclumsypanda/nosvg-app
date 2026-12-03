import type { TFunction } from "i18next";
import type { RefObject } from "react";

import type { FileDropInput } from "@/Application/Documents/Interfaces/FileDropInput";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { OpenProjectFileState } from "@/Views/Layouts/Shell/Interfaces/EditorSessionTransition";
import type { CanvasDropTarget } from "@/Views/Models/Editor/Workspace/Interfaces/CanvasDropTarget";
import type { PackCanvasHandle } from "@/Views/Models/Editor/Workspace/Interfaces/PackCanvasHandle";

export interface WorkspaceDropInput
{
  readonly activeSection: string;
  readonly addChatFiles: ((inputs: readonly FileDropInput[]) => Promise<void>) | null;
  readonly addProjectFiles: ((paths: readonly string[]) => Promise<void>) | null;
  readonly canvasHandleRef: RefObject<PackCanvasHandle | null>;
  readonly importDropped: (inputs: readonly FileDropInput[], target: CanvasDropTarget | null) => Promise<boolean>;
  readonly homeService: HomeService;
  readonly activeProjectFile: OpenProjectFileState | null;
  readonly editorSession: EditorSession | null;
  readonly showImportSummary: (session: EditorSession | null) => void;
  readonly showEditor: (session: EditorSession) => Promise<boolean>;
  readonly showProjectFileStateless: (outcome: OpenProjectFileState) => void;
  readonly t: TFunction;
}
