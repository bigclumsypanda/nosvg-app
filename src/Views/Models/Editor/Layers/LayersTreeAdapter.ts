import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";
import { ReparentValidator } from "@/Domain/Layers/Models/ReparentValidator";

import type { LayerDropCheck } from "./Interfaces/LayerDropCheck";
import type { LayerTreeItem } from "./Interfaces/LayerTreeItem";

export class LayersTreeAdapter
{
  static project(tree: SemanticTree): readonly LayerTreeItem[]
  {
    return [...tree.roots].reverse().map((node) => LayersTreeAdapter.toTreeItem(node));
  }

  static displayDropIndexToDocumentIndex(tree: SemanticTree, parentId: string | null, displayIndex: number): number
  {
    const siblings = parentId === null ? tree.roots : (tree.byId.get(parentId)?.children ?? []);
    const count = siblings.length;

    return count - Math.max(0, Math.min(displayIndex, count));
  }

  static matchesFilter(item: LayerTreeItem, term: string): boolean
  {
    const normalizedTerm = term.trim().toLocaleLowerCase();

    if (normalizedTerm.length === 0) {
      return true;
    }

    return [item.name, ...item.tags].some((value) => value.toLocaleLowerCase().includes(normalizedTerm));
  }

  static countFilterMatches(items: readonly LayerTreeItem[], term: string): number
  {
    return items.reduce((count, item) =>
      count
      + (LayersTreeAdapter.matchesFilter(item, term) ? 1 : 0)
      + LayersTreeAdapter.countFilterMatches(item.children ?? [], term), 0);
  }

  static allExpandableIds(items: readonly LayerTreeItem[]): readonly string[]
  {
    const ids: string[] = [];
    LayersTreeAdapter.collectExpandableIds(items, ids);

    return ids;
  }

  static sameIds(left: readonly string[], right: readonly string[]): boolean
  {
    if (left.length !== right.length) {
      return false;
    }

    const rightSet = new Set(right);

    if (rightSet.size !== right.length) {
      return left.every((id) => rightSet.has(id));
    }

    return left.every((id) => rightSet.has(id));
  }

  static findParent(tree: SemanticTree, id: string): SemanticNode | null
  {
    const node = tree.byId.get(id);

    if (node === undefined || node.parentId === null) {
      return null;
    }

    return tree.byId.get(node.parentId) ?? null;
  }

  static findAncestors(tree: SemanticTree, id: string): readonly string[]
  {
    const ancestors: string[] = [];
    let parent = LayersTreeAdapter.findParent(tree, id);

    while (parent !== null) {
      ancestors.unshift(parent.id);
      parent = LayersTreeAdapter.findParent(tree, parent.id);
    }

    return ancestors;
  }

  static findSiblings(tree: SemanticTree, id: string): readonly SemanticNode[]
  {
    return LayersTreeAdapter.findParent(tree, id)?.children ?? tree.roots;
  }

  static normalizeSelection(tree: SemanticTree, ids: readonly string[]): readonly string[]
  {
    const selected = new Set(ids);

    return ids.filter((id) => {
      const node = tree.byId.get(id);

      if (node === undefined) {
        return false;
      }

      let ancestorId = node.parentId;

      while (ancestorId !== null) {
        if (selected.has(ancestorId)) {
          return false;
        }

        ancestorId = tree.byId.get(ancestorId)?.parentId ?? null;
      }

      return true;
    });
  }

  static canDrop(tree: SemanticTree, dragIds: readonly string[], parentId: string | null): LayerDropCheck
  {
    const structure = ReparentValidator.validate(tree, dragIds, parentId);

    if (!structure.allowed) {
      return structure;
    }

    const resolvedSources = dragIds.map((id) => tree.byId.get(id) as SemanticNode);

    if (
      resolvedSources.some((node) => node.locked || node.children.some((child) => LayersTreeAdapter.subtreeHasLocked(child)))
    ) {
      return { allowed: false, reason: "locked-source" };
    }

    const parent = parentId === null ? null : tree.byId.get(parentId);
    const resolvedParent = parent ?? null;

    if (resolvedParent?.locked === true) {
      return { allowed: false, reason: "locked-parent" };
    }

    return { allowed: true, reason: null };
  }

  private static collectExpandableIds(nodes: readonly LayerTreeItem[], ids: string[]): void
  {
    for (const node of nodes) {
      if (node.children !== null && node.children.length > 0) {
        ids.push(node.id);
        LayersTreeAdapter.collectExpandableIds(node.children, ids);
      }
    }
  }

  private static subtreeHasLocked(node: SemanticNode): boolean
  {
    if (node.locked) {
      return true;
    }

    return node.children.some((child) => LayersTreeAdapter.subtreeHasLocked(child));
  }

  private static childItems(node: SemanticNode): readonly LayerTreeItem[] | null
  {
    if (node.children.length > 0) {
      return [...node.children].reverse().map((child) => LayersTreeAdapter.toTreeItem(child));
    }

    return node.container ? [] : null;
  }

  private static toTreeItem(node: SemanticNode): LayerTreeItem
  {
    return {
      id: node.id,
      name: node.name,
      tags: node.tags,
      locked: node.locked,
      visible: node.visible,
      semanticType: node.children.length > 0 ? "group" : "layer",
      children: LayersTreeAdapter.childItems(node),
    };
  }
}
