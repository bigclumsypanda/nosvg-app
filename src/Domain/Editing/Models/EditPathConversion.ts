import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { LocatedElement } from "../Interfaces/LocatedElement";
import type { PathContour } from "../Interfaces/PathContour";
import { EditTree } from "./EditTree";
import { EditTreeMutation } from "./EditTreeMutation";
import { ShapePathConverter } from "./ShapePathConverter";

export class EditPathConversion
{
  static toPath(root: SvgElement, keys: readonly string[]): SvgElement
  {
    let current = root;

    for (const target of EditPathConversion.shapes(root, keys)) {
      const key = EditTree.keyOf(target.node) ?? "";
      const located = EditTree.locate(current, key);

      if (located === undefined || located.node.name === "path") {
        continue;
      }

      current = EditTreeMutation.replace(current, located.path, ShapePathConverter.toPathElement(located.node));
    }

    return current;
  }

  static contoursOf(root: SvgElement, key: string): readonly PathContour[]
  {
    const located = EditTree.locate(root, key);

    return located === undefined || !ShapePathConverter.isShape(located.node) ? [] : ShapePathConverter.contours(located.node);
  }

  static setContours(root: SvgElement, key: string, contours: readonly PathContour[]): SvgElement
  {
    const located = EditTree.locate(root, key);

    if (located === undefined || !ShapePathConverter.isShape(located.node)) {
      return root;
    }

    if (contours.length === 0) {
      return EditTreeMutation.remove(root, located.path);
    }

    return EditTreeMutation.replace(root, located.path, ShapePathConverter.toPathElement(located.node, contours));
  }

  private static shapes(root: SvgElement, keys: readonly string[]): readonly LocatedElement[]
  {
    return EditTree.topmost(root, keys).flatMap((key) => {
      const located = EditTree.locate(root, key);

      if (located === undefined) {
        return [];
      }

      if (!EditTree.isGroup(located.node)) {
        return ShapePathConverter.isShape(located.node) ? [located] : [];
      }

      return EditTree.descendants(located.node).filter((entry) => ShapePathConverter.isShape(entry.node));
    });
  }
}
