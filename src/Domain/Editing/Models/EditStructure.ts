import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { EDIT_LABEL_ATTRIBUTE } from "../Config/EditingConfig";
import type { LocatedElement } from "../Interfaces/LocatedElement";
import type { ZOrderMove } from "../Types/ZOrderMove";
import { EditCloner } from "./EditCloner";
import { EditDefs } from "./EditDefs";
import type { EditIdAllocator } from "./EditIdAllocator";
import { EditMatrices } from "./EditMatrices";
import { EditTree } from "./EditTree";
import { EditTreeMutation } from "./EditTreeMutation";

export class EditStructure
{
  static remove(root: SvgElement, keys: readonly string[]): SvgElement
  {
    const paths = EditStructure.paths(root, EditTree.topmost(root, keys));

    return EditTreeMutation.deepestLastFirst(paths).reduce((current, path) => EditTreeMutation.remove(current, path), root);
  }

  static duplicate(root: SvgElement, keys: readonly string[], input: { readonly ids: EditIdAllocator; readonly nextKey: () => string }): { readonly root: SvgElement; readonly keys: readonly string[] }
  {
    const located = EditStructure.located(root, EditTree.topmost(root, keys));
    const ordered = [...located].sort((left, right) => EditTreeMutation.compare(right.path, left.path));
    const copies: string[] = [];
    let current = root;

    for (const entry of ordered) {
      const copy = EditCloner.clone(entry.node, input);
      current = EditTreeMutation.insert(current, entry.path.slice(0, -1), EditTreeMutation.last(entry.path) + 1, copy);
      copies.push(EditTree.keyOf(copy) ?? "");
    }

    return { root: current, keys: copies };
  }

  static reorder(root: SvgElement, keys: readonly string[], move: ZOrderMove): SvgElement
  {
    const located = EditStructure.located(root, EditTree.topmost(root, keys));
    const ordered = move === "raise" || move === "top" ? [...located].reverse() : located;

    return ordered.reduce((current, entry) => EditStructure.reorderOne(current, EditTree.keyOf(entry.node) ?? "", move), root);
  }

  static moveInto(root: SvgElement, key: string, target: { readonly parentKey: string; readonly index: number; readonly base: Matrix2D }): SvgElement
  {
    const moving = EditTree.locate(root, key);
    const parent = EditTree.locate(root, target.parentKey);

    if (moving === undefined || parent === undefined || moving.path.length === 0) {
      return root;
    }

    const intoGroup = parent.path.length === 0 || EditTree.isGroup(parent.node);

    if (!intoGroup || key === target.parentKey || EditTree.isAncestor(moving.path, parent.path)) {
      return root;
    }

    const before = EditMatrices.parentToFrame(root, moving.path, target.base);
    const withoutMoving = EditTreeMutation.remove(root, moving.path);
    const newParent = EditTree.locate(withoutMoving, target.parentKey);

    if (newParent === undefined) {
      return root;
    }

    const after = EditMatrices.elementToFrame(withoutMoving, newParent.path, target.base);
    const node = EditStructure.withTransform(moving.node, AffineMatrix.multiply(AffineMatrix.multiply(AffineMatrix.invert(after), before), EditMatrices.own(moving.node)));
    const index = Math.max(0, Math.min(target.index, newParent.node.children.length));

    return EditTreeMutation.insert(withoutMoving, newParent.path, index, node);
  }

  static setVisible(root: SvgElement, key: string, visible: boolean): SvgElement
  {
    return EditStructure.setAttribute(root, key, "display", visible ? null : "none");
  }

  static setLabel(root: SvgElement, key: string, label: string): SvgElement
  {
    const trimmed = label.trim();

    return EditStructure.setAttribute(root, key, EDIT_LABEL_ATTRIBUTE, trimmed.length === 0 ? null : trimmed);
  }

  static insert(root: SvgElement, node: SvgElement, parentKey: string | null): SvgElement
  {
    const parent = parentKey === null ? undefined : EditTree.locate(root, parentKey);
    const parentPath = parent === undefined || !EditTree.isGroup(parent.node) ? [] : parent.path;
    const parentNode = parent === undefined || parentPath.length === 0 ? root : parent.node;

    return EditTreeMutation.insert(root, parentPath, parentNode.children.length, node);
  }

  static place(
    root: SvgElement,
    element: SvgElement,
    input: { readonly base: Matrix2D; readonly nextKey: () => string; readonly definitions: readonly SvgElement[] },
  ): { readonly root: SvgElement; readonly key: string }
  {
    const toLayer = AffineMatrix.invert(EditMatrices.elementToFrame(root, [], input.base));
    const placed = EditTree.annotate(EditStructure.withTransform(element, AffineMatrix.multiply(toLayer, EditMatrices.own(element))), input.nextKey);
    const withDefinitions = input.definitions.reduce((current, definition) => EditDefs.ensure(current, definition), root);

    return { root: EditStructure.insert(withDefinitions, placed, null), key: EditTree.keyOf(placed) ?? "" };
  }

  static withTransform(node: SvgElement, matrix: Matrix2D): SvgElement
  {
    const value = EditMatrices.format(matrix);
    const attrs = node.attrs.filter(([name]) => name !== "transform" && name !== "transform-origin");

    return { ...node, attrs: value === null ? attrs : [...attrs, ["transform", value]] };
  }

  static located(root: SvgElement, keys: readonly string[]): readonly LocatedElement[]
  {
    return keys
      .map((key) => EditTree.locate(root, key))
      .filter((entry): entry is LocatedElement => entry !== undefined && entry.path.length > 0)
      .sort((left, right) => EditTreeMutation.compare(left.path, right.path));
  }

  private static reorderOne(root: SvgElement, key: string, move: ZOrderMove): SvgElement
  {
    const located = EditTree.locate(root, key);

    if (located === undefined || located.path.length === 0) {
      return root;
    }

    const parentPath = located.path.slice(0, -1);
    const parent = EditStructure.parentOf(root, parentPath);
    const siblings = parent.children.map((child, index) => ({ child, index })).filter((entry) => EditTree.isObject(entry.child)).map((entry) => entry.index);
    const current = EditTreeMutation.last(located.path);
    const position = siblings.indexOf(current);
    const target = EditStructure.targetIndex(siblings, position, move);

    if (target === undefined || target === current) {
      return root;
    }

    const without = EditTreeMutation.remove(root, located.path);

    return EditTreeMutation.insert(without, parentPath, target, located.node);
  }

  private static targetIndex(siblings: readonly number[], position: number, move: ZOrderMove): number | undefined
  {
    switch (move) {
      case "raise":
        return siblings[position + 1];

      case "lower":
        return siblings[position - 1];

      case "top":
        return siblings[siblings.length - 1];

      case "bottom":
        return siblings[0];
    }
  }

  private static parentOf(root: SvgElement, parentPath: ChildPath): SvgElement
  {
    let node = root;

    for (const index of parentPath) {
      const child = node.children[index];

      if (child === undefined || child.kind !== "element") {
        return node;
      }

      node = child;
    }

    return node;
  }

  private static setAttribute(root: SvgElement, key: string, name: string, value: string | null): SvgElement
  {
    const located = EditTree.locate(root, key);

    return located === undefined ? root : EditTreeMutation.setAttribute(root, located.path, name, value);
  }

  private static paths(root: SvgElement, keys: readonly string[]): readonly ChildPath[]
  {
    return EditStructure.located(root, keys).map((entry) => entry.path);
  }
}
