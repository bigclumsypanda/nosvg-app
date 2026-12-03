import type { SvgElement } from "../Interfaces/SvgElement";
import type { SvgTree } from "../Interfaces/SvgTree";
import type { ChildPath } from "../Types/ChildPath";
import type { SvgNode } from "../Types/SvgNode";
import { SvgNavigation } from "./SvgNavigation";

export class SvgMutations
{
  static setAttribute(tree: SvgTree, path: ChildPath, name: string, value: string | null): SvgTree
  {
    return SvgMutations.withRoot(
      tree,
      SvgMutations.updateElement(tree.root, path, (element) => {
        if (value === null) {
          return { ...element, attrs: element.attrs.filter(([n]) => n !== name) };
        }

        const existing = element.attrs.findIndex(([n]) => n === name);

        if (existing < 0) {
          return { ...element, attrs: [...element.attrs, [name, value]] };
        }

        return {
          ...element,
          attrs: element.attrs.map((entry, index) => index === existing ? ([name, value] as const) : entry),
        };
      }),
    );
  }

  static setTextContent(tree: SvgTree, path: ChildPath, value: string): SvgTree
  {
    return SvgMutations.withRoot(
      tree,
      SvgMutations.updateElement(tree.root, path, (element) => ({
        ...element,
        children: [{ kind: "text", data: value }],
      })),
    );
  }

  static insertChild(tree: SvgTree, parentPath: ChildPath, index: number, node: SvgNode): SvgTree
  {
    return SvgMutations.withRoot(
      tree,
      SvgMutations.updateElement(tree.root, parentPath, (parent) => {
        const children = [...parent.children];
        const clamped = Math.max(0, Math.min(index, children.length));
        children.splice(clamped, 0, node);

        return { ...parent, children };
      }),
    );
  }

  static removeChild(tree: SvgTree, parentPath: ChildPath, index: number): { tree: SvgTree; node: SvgNode }
  {
    const parent = SvgNavigation.nodeAt(tree, parentPath) as SvgElement;
    const node = parent.children[index];

    if (node === undefined) {
      throw new Error(`cannot remove child ${index} under ${parentPath.join(".")}`);
    }

    return {
      tree: SvgMutations.withRoot(
        tree,
        SvgMutations.updateElement(tree.root, parentPath, (element) => ({
          ...element,
          children: element.children.filter((_, childIndex) => childIndex !== index),
        })),
      ),
      node,
    };
  }

  static replaceChild(tree: SvgTree, parentPath: ChildPath, index: number, node: SvgNode): { tree: SvgTree; replaced: SvgNode }
  {
    const parent = SvgNavigation.nodeAt(tree, parentPath) as SvgElement;
    const replaced = parent.children[index];

    if (replaced === undefined) {
      throw new Error(`cannot replace child ${index} under ${parentPath.join(".")}`);
    }

    return {
      tree: SvgMutations.withRoot(
        tree,
        SvgMutations.updateElement(tree.root, parentPath, (element) => ({
          ...element,
          children: element.children.map((child, childIndex) => childIndex === index ? node : child),
        })),
      ),
      replaced,
    };
  }

  static moveNode(tree: SvgTree, fromParentPath: ChildPath, fromIndex: number, toParentPath: ChildPath, toIndex: number): SvgTree
  {
    const sourcePath: ChildPath = [...fromParentPath, fromIndex];

    if (SvgNavigation.isPathWithinOrEqual(sourcePath, toParentPath)) {
      throw new Error("cannot move a node into itself or its own descendant");
    }

    const removed = SvgMutations.removeChild(tree, fromParentPath, fromIndex);
    const sameParent = SvgNavigation.pathsEqual(fromParentPath, toParentPath);
    const adjusted = sameParent && fromIndex < toIndex ? toIndex - 1 : toIndex;
    const adjustedParentPath = SvgMutations.adjustPathAfterRemoval(toParentPath, fromParentPath, fromIndex);

    return SvgMutations.insertChild(removed.tree, adjustedParentPath, adjusted, removed.node);
  }

  static wrapChildren(tree: SvgTree, parentPath: ChildPath, indices: readonly number[], wrapper: SvgElement): SvgTree
  {
    const parent = SvgNavigation.nodeAt(tree, parentPath) as SvgElement;
    const sorted = [...indices].sort((a, b) => a - b);

    const wrapped: SvgNode[] = sorted.map((index) => {
      const child = parent.children[index];

      if (child === undefined) {
        throw new Error(`cannot wrap missing child ${index}`);
      }

      return child;
    });

    const firstIndex = sorted[0]!;
    const removeSet = new Set(sorted);
    const remaining = parent.children.filter((_, index) => !removeSet.has(index));
    const group: SvgElement = { ...wrapper, children: wrapped };
    remaining.splice(firstIndex, 0, group);

    return SvgMutations.withRoot(tree, SvgMutations.updateElement(tree.root, parentPath, (element) => ({ ...element, children: remaining })));
  }

  static unwrapNode(tree: SvgTree, path: ChildPath): { tree: SvgTree; group: SvgElement }
  {
    const group = SvgNavigation.nodeAt(tree, path);

    if (group.kind !== "element") {
      throw new Error(`cannot ungroup a non-element node at ${path.join(".")}`);
    }

    if (path.length === 0) {
      throw new Error("cannot ungroup the document root");
    }

    const parentPath = path.slice(0, -1);
    const index = path[path.length - 1]!;

    return {
      tree: SvgMutations.withRoot(
        tree,
        SvgMutations.updateElement(tree.root, parentPath, (parent) => ({
          ...parent,
          children: [
            ...parent.children.slice(0, index),
            ...group.children,
            ...parent.children.slice(index + 1),
          ],
        })),
      ),
      group,
    };
  }

  private static adjustPathAfterRemoval(path: ChildPath, removedParentPath: ChildPath, removedIndex: number): ChildPath
  {
    if (!SvgNavigation.isPathWithinOrEqual(removedParentPath, path) || path.length <= removedParentPath.length) {
      return path;
    }

    const shiftedIndex = path[removedParentPath.length]!;

    if (shiftedIndex <= removedIndex) {
      return path;
    }

    return [
      ...path.slice(0, removedParentPath.length),
      shiftedIndex - 1,
      ...path.slice(removedParentPath.length + 1),
    ];
  }

  private static withRoot(tree: SvgTree, root: SvgElement): SvgTree
  {
    return { root, trailing: tree.trailing };
  }

  private static updateElement(element: SvgElement, path: ChildPath, update: (element: SvgElement) => SvgElement): SvgElement
  {
    if (path.length === 0) {
      return update(element);
    }

    const [head, ...rest] = path;

    return {
      ...element,
      children: element.children.map((child, index) => {
        if (index !== head || child.kind !== "element") {
          return child;
        }

        return SvgMutations.updateElement(child, rest, update);
      }),
    };
  }
}
