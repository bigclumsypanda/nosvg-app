import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

export class SemanticVisibility
{
  static effectiveVisibility(tree: SvgTree, path: ChildPath): boolean
  {
    let current = SemanticVisibility.nodeAtElement(tree, path);
    let currentPath = path;

    while (current !== null) {
      if (SvgNavigation.getAttribute(current, "display") === "none") {
        return false;
      }

      const visibility = SvgNavigation.getAttribute(current, "visibility");

      if (visibility === "hidden" || visibility === "collapse") {
        return false;
      }

      if (currentPath.length === 0) {
        break;
      }

      currentPath = currentPath.slice(0, -1);
      current = SemanticVisibility.nodeAtElement(tree, currentPath);
    }

    return true;
  }

  static managedAncestorIds(tree: SvgTree, path: ChildPath): string[]
  {
    const ids: string[] = [];
    let currentPath = path;

    while (currentPath.length > 0) {
      currentPath = currentPath.slice(0, -1);
      const node = SemanticVisibility.nodeAtElement(tree, currentPath);

      if (node === null) {
        break;
      }

      const id = SvgNavigation.getAttribute(node, "data-nosvg-id");

      if (id !== undefined && id.length > 0) {
        ids.unshift(id);
      }
    }

    return ids;
  }

  private static nodeAtElement(tree: SvgTree, path: ChildPath): SvgElement | null
  {
    let node: SvgElement | null = tree.root;

    for (const index of path) {
      if (node === null) {
        return null;
      }

      const child: SvgNode | undefined = node.children[index];
      node = child?.kind === "element" ? child : null;
    }

    return node;
  }
}
