import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { BrokenParameterBinding } from "@/Domain/Parameters/Interfaces/BrokenParameterBinding";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

import type { SelectionModel } from "./SelectionModel";

export interface SelectionInspectorProps
{
  readonly session: EditorSession;
  readonly model: SelectionModel;
  readonly diagnostics: readonly BrokenParameterBinding[];
  readonly onExportSelection?: (ids: readonly string[]) => void | Promise<void>;
  readonly sortingLayers: readonly SortingLayer[];
  readonly onManageSortingLayers?: () => void;
}
