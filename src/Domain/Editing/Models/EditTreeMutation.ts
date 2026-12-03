import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

export class EditTreeMutation
{
  static replace(root: SvgElement, path: ChildPath, node: SvgNode): SvgElement
  {
    if (path.length === 0) {
      return node.kind === "element" ? node : root;
    }

    return SvgMutations.replaceChild(EditTreeMutation.tree(root), path.slice(0, -1), EditTreeMutation.last(path), node).tree.root;
  }

  static remove(root: SvgElement, path: ChildPath): SvgElement
  {
    return SvgMutations.removeChild(EditTreeMutation.tree(root), path.slice(0, -1), EditTreeMutation.last(path)).tree.root;
  }

  static insert(root: SvgElement, parentPath: ChildPath, index: number, node: SvgNode): SvgElement
  {
    return SvgMutations.insertChild(EditTreeMutation.tree(root), parentPath, index, node).root;
  }

  static setAttribute(root: SvgElement, path: ChildPath, name: string, value: string | null): SvgElement
  {
    return SvgMutations.setAttribute(EditTreeMutation.tree(root), path, name, value).root;
  }

  static last(path: ChildPath): number
  {
    return path[path.length - 1] ?? 0;
  }

  static deepestLastFirst(paths: readonly ChildPath[]): readonly ChildPath[]
  {
    return [...paths].sort((left, right) => EditTreeMutation.compare(right, left));
  }

  static compare(left: ChildPath, right: ChildPath): number
  {
    const length = Math.min(left.length, right.length);

    for (let depth = 0; depth < length; depth += 1) {
      const difference = (left[depth] ?? 0) - (right[depth] ?? 0);

      if (difference !== 0) {
        return difference;
      }
    }

    return left.length - right.length;
  }

  private static tree(root: SvgElement): SvgTree
  {
    return { root, trailing: "" };
  }
}
