import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";

import type { LayerEditBlocker } from "../Types/LayerEditBlocker";

export class LayerEditEligibility
{
  static blocker(tree: SemanticTree, layerId: string): LayerEditBlocker | null
  {
    const node = tree.byId.get(layerId);

    if (node === undefined) {
      return "missing";
    }

    if (node.id === BASE_LAYER_ID) {
      return "base";
    }

    if (node.locked) {
      return "locked";
    }

    return node.children.length > 0 ? "has-children" : null;
  }
}
