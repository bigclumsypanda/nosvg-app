import type { ReactNode } from "react";

import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { LayerEditingMenu } from "../../../Models/Editor/Layers/Interfaces/LayerEditingMenu";

export interface VectorizeEntry
{
  readonly dialog: ReactNode;
  readonly openFile?: (file: WorkspaceFile) => void;
  readonly layerEditing: LayerEditingMenu;
}
