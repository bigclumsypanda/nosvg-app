import type { EditorWorkspaceView } from "@/Views/Models/Editor/Layout/Types/EditorWorkspaceView";

export interface FullViewInput
{
  readonly drawingActive: boolean;
  readonly view: EditorWorkspaceView;
  readonly showCanvas: () => void;
}
