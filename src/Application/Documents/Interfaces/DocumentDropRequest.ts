import type { EditorProjectContext } from "@/Application/Editor/Interfaces/EditorProjectContext";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";

import type { FileDropTarget } from "../Types/FileDropTarget";
import type { FileDropInput } from "./FileDropInput";

export interface DocumentDropRequest
{
  readonly inputs: readonly FileDropInput[];
  readonly target: FileDropTarget;
  readonly project?: EditorProjectContext;
  readonly currentSession?: EditorSession | null;
}
