import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";

import type { LayerTreeItem } from "../../Layers/Interfaces/LayerTreeItem";
import { LayersTreeAdapter } from "../../Layers/LayersTreeAdapter";

export class DrawingLayerList
{
  static of(tree: SemanticTree): readonly LayerTreeItem[]
  {
    return LayersTreeAdapter.project(tree).flatMap((item) => item.id === BASE_LAYER_ID ? (item.children ?? []) : [item]);
  }
}
