import type { RefObject } from "react";
import type { TreeApi } from "react-arborist";

import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";

import type { LayerTreeItem } from "../../../Models/Editor/Layers/Interfaces/LayerTreeItem";
import type { usePackTreeMutations } from "../usePackTreeMutations";

export interface PackTreeLayerMenuActionsInput
{
  readonly mutations: ReturnType<typeof usePackTreeMutations>;
  readonly trees: ReadonlyMap<string, SemanticTree>;
  readonly treeRef: RefObject<TreeApi<LayerTreeItem> | undefined>;
  readonly selectAfterLayerMutation: (frameId: string, plainIds: readonly string[]) => void;
  readonly startRename: (nodeIds: readonly string[]) => void;
}
