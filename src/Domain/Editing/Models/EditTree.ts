import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import { EDIT_GROUP_ELEMENTS, EDIT_KEY_ATTRIBUTE, EDIT_LABEL_ATTRIBUTE, EDIT_OBJECT_ELEMENTS } from "../Config/EditingConfig";
import type { EditObject } from "../Interfaces/EditObject";
import type { LocatedElement } from "../Interfaces/LocatedElement";
import type { EditObjectKind } from "../Types/EditObjectKind";

export class EditTree
{
  static annotate(root: SvgElement, nextKey: () => string): SvgElement
  {
    return EditTree.annotateElement(root, nextKey);
  }

  static strip(root: SvgElement): SvgElement
  {
    return {
      ...root,
      attrs: root.attrs.filter(([name]) => name !== EDIT_KEY_ATTRIBUTE),
      children: root.children.map((child) => (child.kind === "element" ? EditTree.strip(child) : child)),
    };
  }

  static keyOf(node: SvgElement): string | undefined
  {
    return SvgNavigation.getAttribute(node, EDIT_KEY_ATTRIBUTE);
  }

  static isObject(node: SvgNode): node is SvgElement
  {
    return node.kind === "element" && EDIT_OBJECT_ELEMENTS.has(node.name);
  }

  static isGroup(node: SvgElement): boolean
  {
    return EDIT_GROUP_ELEMENTS.has(node.name);
  }

  static locate(root: SvgElement, key: string): LocatedElement | undefined
  {
    return EditTree.find(root, [], (node) => EditTree.keyOf(node) === key);
  }

  static descendants(root: SvgElement): readonly LocatedElement[]
  {
    const found: LocatedElement[] = [];
    EditTree.collect(root, [], found);

    return found;
  }

  static objects(root: SvgElement, locked: ReadonlySet<string>): readonly EditObject[]
  {
    return EditTree.childObjects(root, locked);
  }

  static kindOf(node: SvgElement): EditObjectKind
  {
    if (EditTree.isGroup(node)) {
      return "group";
    }

    return node.name as EditObjectKind;
  }

  static topmost(root: SvgElement, keys: readonly string[]): readonly string[]
  {
    const paths = keys
      .map((key) => ({ key, located: EditTree.locate(root, key) }))
      .filter((entry): entry is { key: string; located: LocatedElement } => entry.located !== undefined);

    return paths
      .filter((entry) => !paths.some((other) => other !== entry && EditTree.isAncestor(other.located.path, entry.located.path)))
      .map((entry) => entry.key);
  }

  static isAncestor(ancestor: ChildPath, path: ChildPath): boolean
  {
    return ancestor.length < path.length && ancestor.every((index, depth) => path[depth] === index);
  }

  private static annotateElement(node: SvgElement, nextKey: () => string): SvgElement
  {
    const children = node.children.map((child) => (child.kind === "element" && EditTree.isObject(child) ? EditTree.annotateElement(child, nextKey) : child));
    const needsKey = EditTree.keyOf(node) === undefined;

    return { ...node, attrs: needsKey ? [...node.attrs, [EDIT_KEY_ATTRIBUTE, nextKey()]] : node.attrs, children };
  }

  private static find(node: SvgElement, path: ChildPath, predicate: (element: SvgElement) => boolean): LocatedElement | undefined
  {
    if (predicate(node)) {
      return { node, path };
    }

    for (const [index, child] of node.children.entries()) {
      if (!EditTree.isObject(child)) {
        continue;
      }

      const found = EditTree.find(child, [...path, index], predicate);

      if (found !== undefined) {
        return found;
      }
    }

    return undefined;
  }

  private static collect(node: SvgElement, path: ChildPath, found: LocatedElement[]): void
  {
    for (const [index, child] of node.children.entries()) {
      if (!EditTree.isObject(child)) {
        continue;
      }

      const childPath = [...path, index];
      found.push({ node: child, path: childPath });
      EditTree.collect(child, childPath, found);
    }
  }

  private static childObjects(node: SvgElement, locked: ReadonlySet<string>): readonly EditObject[]
  {
    const objects: EditObject[] = [];

    for (const child of node.children) {
      if (!EditTree.isObject(child)) {
        continue;
      }

      const key = EditTree.keyOf(child) ?? "";

      objects.push({
        key,
        kind: EditTree.kindOf(child),
        name: SvgNavigation.getAttribute(child, EDIT_LABEL_ATTRIBUTE) ?? SvgNavigation.getAttribute(child, "id") ?? "",
        visible: SvgNavigation.getAttribute(child, "display") !== "none",
        locked: locked.has(key),
        children: EditTree.isGroup(child) ? EditTree.childObjects(child, locked) : [],
      });
    }

    return objects.reverse();
  }
}
