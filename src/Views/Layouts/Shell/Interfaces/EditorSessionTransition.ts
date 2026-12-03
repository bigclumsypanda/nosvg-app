import type { RefObject } from "react";

import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { PendingTransition } from "./PendingTransition";
import type { Transition } from "./Transition";

export interface OpenProjectFileState
{
  readonly project: ProjectFile;
  readonly path: string | null;
}

export interface EditorSessionTransition
{
  readonly activeSection: string;
  readonly setActiveSection: (section: string) => void;
  readonly activeProjectFile: OpenProjectFileState | null;
  readonly setActiveProjectFile: (project: OpenProjectFileState | null) => void;
  readonly editorSession: EditorSession | null;
  readonly editorSessionRef: RefObject<EditorSession | null>;
  readonly showEditorRef: RefObject<(session: EditorSession) => Promise<boolean>>;
  readonly pendingTransition: PendingTransition | null;
  readonly showEditor: (session: EditorSession) => Promise<boolean>;
  readonly switchWorkspaceSession: (session: EditorSession | null) => void;
  readonly leaveEditor: () => void;
  readonly requestTransition: (transition: Transition) => Promise<boolean>;
  readonly showProjectFileOpened: (outcome: OpenProjectFileState) => void;
  readonly showProjectFileStateless: (outcome: OpenProjectFileState) => void;
  readonly resolvePendingTransition: (decision: "save" | "discard") => Promise<void>;
  readonly cancelPendingTransition: () => void;
}
