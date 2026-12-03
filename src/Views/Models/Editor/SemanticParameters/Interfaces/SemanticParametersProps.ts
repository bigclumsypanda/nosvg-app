import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import type { BrokenParameterBinding } from "@/Domain/Parameters/Interfaces/BrokenParameterBinding";

import type { ParameterListMode } from "../Types/ParameterListMode";

export interface SemanticParametersProps
{
  readonly session: EditorSession;
  readonly roots: readonly SemanticNode[];
  readonly diagnostics: readonly BrokenParameterBinding[];
  readonly mode: ParameterListMode;
}
