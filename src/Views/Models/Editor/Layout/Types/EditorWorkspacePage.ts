import type { EditorWorkspaceView } from "./EditorWorkspaceView";

export type EditorWorkspacePage = Exclude<EditorWorkspaceView, "canvas">;
