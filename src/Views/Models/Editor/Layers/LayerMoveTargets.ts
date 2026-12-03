import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";

import type { LayerMoveTarget } from "./Interfaces/LayerMoveTarget";
import { LayersTreeAdapter } from "./LayersTreeAdapter";

export class LayerMoveTargets
{
  static of(tree: SemanticTree, ids: readonly string[]): readonly LayerMoveTarget[]
  {
    const parents = new Set(ids.map((id) => tree.byId.get(id)?.parentId ?? null));
    const targets: LayerMoveTarget[] = [];

    const visit = (nodes: readonly SemanticNode[], depth: number): void => {
      for (const node of [...nodes].reverse()) {
        const isBase = node.id === BASE_LAYER_ID;
        const accepts = !parents.has(node.id) && LayersTreeAdapter.canDrop(tree, ids, node.id).allowed;

        if (!isBase && accepts) {
          targets.push({ id: node.id, name: node.name, depth });
        }

        visit(node.children, isBase ? depth : depth + 1);
      }
    };

    visit(tree.roots, 0);

    return targets;
  }
}
