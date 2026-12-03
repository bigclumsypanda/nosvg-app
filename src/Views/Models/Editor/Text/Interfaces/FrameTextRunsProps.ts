import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";

export interface FrameTextRunsProps
{
  readonly session: EditorSession;
  readonly roots: readonly SemanticNode[];
}
