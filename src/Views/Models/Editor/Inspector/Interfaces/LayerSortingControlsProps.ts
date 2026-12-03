import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

import type { SelectionModel } from "./SelectionModel";

export interface LayerSortingControlsProps
{
  readonly session: EditorSession;
  readonly model: SelectionModel;
  readonly sortingLayers: readonly SortingLayer[];
  readonly onManageSortingLayers?: () => void;
}
