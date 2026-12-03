import { DATA_NOSVG_ID } from "../Config/SvgLimits";
import type { SvgElement } from "../Interfaces/SvgElement";
import type { SvgTree } from "../Interfaces/SvgTree";
import type { ChildPath } from "../Types/ChildPath";
import type { SvgNode } from "../Types/SvgNode";

export class SvgNavigation
{
  static nodeAt(tree: SvgTree, path: ChildPath): SvgNode
  {
    let node: SvgNode = tree.root;

    for (const index of path) {
      if (node.kind !== "element") {
        throw new Error(`path ${path.join(".")} crosses a non-element node`);
      }

      const child: SvgNode | undefined = node.children[index];

      if (child === undefined) {
        throw new Error(`path ${path.join(".")} is out of range`);
      }

      node = child;
    }

    return node;
  }

  static isElement(node: SvgNode): node is SvgElement
  {
    return node.kind === "element";
  }

  static getAttribute(element: SvgElement, name: string): string | undefined
  {
    for (const [attrName, value] of element.attrs) {
      if (attrName === name) {
        return value;
      }
    }

    return undefined;
  }

  static findByManagedId(tree: SvgTree, id: string): { node: SvgElement; path: ChildPath } | undefined
  {
    return SvgNavigation.findFirst(tree, (element) => SvgNavigation.getAttribute(element, DATA_NOSVG_ID) === id);
  }

  static findBySvgId(tree: SvgTree, id: string): { node: SvgElement; path: ChildPath } | undefined
  {
    return SvgNavigation.findFirst(tree, (element) => SvgNavigation.getAttribute(element, "id") === id);
  }

  static resolveTarget(tree: SvgTree, id: string): { node: SvgElement; path: ChildPath } | undefined
  {
    return SvgNavigation.findByManagedId(tree, id) ?? SvgNavigation.findBySvgId(tree, id);
  }

  static findFirst(tree: SvgTree, predicate: (element: SvgElement) => boolean): { node: SvgElement; path: ChildPath } | undefined
  {
    const found = SvgNavigation.findInElement(tree.root, [], predicate);

    return found;
  }

  static pathsEqual(a: ChildPath, b: ChildPath): boolean
  {
    return a.length === b.length && a.every((value, index) => value === b[index]);
  }

  static isPathWithinOrEqual(prefix: ChildPath, path: ChildPath): boolean
  {
    return prefix.length <= path.length && prefix.every((value, index) => value === path[index]);
  }

  static findDuplicateManagedId(root: SvgElement): string | null
  {
    const seen = new Set<string>();
    const stack: SvgElement[] = [root];

    while (stack.length > 0) {
      const element = stack.pop()!;
      const id = SvgNavigation.getAttribute(element, DATA_NOSVG_ID);

      if (id !== undefined) {
        if (seen.has(id)) {
          return id;
        }

        seen.add(id);
      }

      for (const child of element.children) {
        if (child.kind === "element") {
          stack.push(child);
        }
      }
    }

    return null;
  }

  static isManagedId(value: string): boolean
  {
    return (
      value.length > 0
      && value.length <= 64
      && /^[A-Za-z0-9]/.test(value)
      && /^[A-Za-z0-9._-]*$/.test(value)
    );
  }

  static approxNodeBytes(node: SvgNode): number
  {
    switch (node.kind) {
      case "text":
        return node.data.length;

      case "comment":
        return node.data.length + 7;

      case "element": {
        let size = node.name.length + 2;

        for (const [name, value] of node.attrs) {
          size += name.length + value.length + 3;
        }

        return size;
      }
    }
  }

  private static findInElement(element: SvgElement, path: ChildPath, predicate: (element: SvgElement) => boolean): { node: SvgElement; path: ChildPath } | undefined
  {
    if (predicate(element)) {
      return { node: element, path };
    }

    for (let index = 0; index < element.children.length; index++) {
      const child = element.children[index];

      if (child?.kind === "element") {
        const found = SvgNavigation.findInElement(child, [...path, index], predicate);

        if (found !== undefined) {
          return found;
        }
      }
    }

    return undefined;
  }
}
