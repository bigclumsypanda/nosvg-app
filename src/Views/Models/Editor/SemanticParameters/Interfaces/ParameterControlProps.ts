import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";

import type { ParameterModel } from "../Types/ParameterModel";

export interface ParameterControlProps
{
  readonly session: EditorSession;
  readonly model: ParameterModel;
  readonly selectionKey: string;
}
