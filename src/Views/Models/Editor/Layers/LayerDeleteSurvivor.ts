import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";

import { LayersTreeAdapter } from "./LayersTreeAdapter";

export class LayerDeleteSurvivor
{
  static choose(tree: SemanticTree, deletedNodes: readonly SemanticNode[]): string | null
  {
    const deletedIds = new Set(deletedNodes.map((node) => node.id));
    const first = deletedNodes[0];

    if (first === undefined) {
      return tree.roots[0]?.id ?? null;
    }

    const siblings = LayersTreeAdapter.findSiblings(tree, first.id);
    const firstIndex = siblings.findIndex((node) => node.id === first.id);
    const next = siblings.slice(firstIndex + 1).find((node) => !deletedIds.has(node.id));

    if (next !== undefined) {
      return next.id;
    }

    const previous = [...siblings.slice(0, firstIndex)]
      .reverse()
      .find((node) => !deletedIds.has(node.id));

    if (previous !== undefined) {
      return previous.id;
    }

    const parent = LayersTreeAdapter.findParent(tree, first.id);

    return parent?.id ?? tree.roots.find((node) => !deletedIds.has(node.id))?.id ?? null;
  }
}
