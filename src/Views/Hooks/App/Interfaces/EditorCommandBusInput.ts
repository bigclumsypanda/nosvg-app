import type { RefObject } from "react";

import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { PackCanvasHandle } from "@/Views/Models/Editor/Workspace/Interfaces/PackCanvasHandle";

export interface EditorCommandBusInput
{
  readonly session: EditorSession | null;
  readonly canvasHandleRef: RefObject<PackCanvasHandle | null>;
  readonly leaveEditor: () => void;
  readonly openProjectSettings: () => void;
  readonly navigateDocument: (direction: "previous" | "next") => Promise<void>;
  readonly saveAs: () => Promise<void>;
  readonly exportDocument: () => Promise<void>;
  readonly toggleFullView: () => void;
}
