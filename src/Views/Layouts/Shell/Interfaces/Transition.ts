import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export interface OpenProjectFileOutcome
{
  readonly project: ProjectFile;
  readonly path: string | null;
}

export interface Transition
{
  readonly nextSession: EditorSession | null;
  readonly section: "home" | "editor";
  readonly projectFile?: OpenProjectFileOutcome | null;
}
