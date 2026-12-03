import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { BrokenParameterBinding } from "@/Domain/Parameters/Interfaces/BrokenParameterBinding";

import type { ParameterGroup } from "./ParameterGroup";

export interface ParameterGroupControlsProps
{
  readonly session: EditorSession;
  readonly group: ParameterGroup;
  readonly diagnostics: readonly BrokenParameterBinding[];
  readonly selectionKey: string;
}
