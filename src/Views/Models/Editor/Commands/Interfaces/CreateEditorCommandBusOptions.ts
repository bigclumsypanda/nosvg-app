import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";

export interface CreateEditorCommandBusOptions
{
  readonly session: EditorSession;
  readonly onNavigateHome: () => void | Promise<void>;
  readonly onNavigateProject: () => void | Promise<void>;
  readonly onNavigateDocument: (direction: "previous" | "next") => Promise<void>;
  readonly onSaveAs?: () => Promise<void>;
  readonly onViewportCommand?: (command: "zoom-out" | "zoom-reset" | "fit" | "zoom-in") => void;
  readonly onExport?: () => Promise<void>;
  readonly onToggleFullView?: () => void;
}
