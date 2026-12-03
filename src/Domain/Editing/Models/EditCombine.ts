import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { EditCloner } from "./EditCloner";
import type { EditIdAllocator } from "./EditIdAllocator";
import { EditMatrices } from "./EditMatrices";
import { EditPathConversion } from "./EditPathConversion";
import { EditStructure } from "./EditStructure";
import { EditTree } from "./EditTree";
import { EditTreeMutation } from "./EditTreeMutation";
import { PathModel } from "./PathModel";
import { ShapePathConverter } from "./ShapePathConverter";

export class EditCombine
{
  static combine(root: SvgElement, keys: readonly string[], base: Matrix2D): { readonly root: SvgElement; readonly key: string | null }
  {
    const shapes = EditStructure.located(root, EditTree.topmost(root, keys)).filter((entry) => ShapePathConverter.isShape(entry.node));
    const bottom = shapes[0];

    if (bottom === undefined || shapes.length < 2) {
      return { root, key: null };
    }

    const toBottom = AffineMatrix.invert(EditMatrices.elementToFrame(root, bottom.path, base));

    const contours = shapes.flatMap((entry) => {
      const matrix = AffineMatrix.multiply(toBottom, EditMatrices.elementToFrame(root, entry.path, base));

      return PathModel.transform(ShapePathConverter.contours(entry.node), matrix);
    });

    const bottomKey = EditTree.keyOf(bottom.node) ?? "";
    const withoutOthers = EditStructure.remove(root, shapes.slice(1).map((entry) => EditTree.keyOf(entry.node) ?? ""));

    return { root: EditPathConversion.setContours(withoutOthers, bottomKey, contours), key: bottomKey };
  }

  static breakApart(
    root: SvgElement,
    keys: readonly string[],
    input: { readonly ids: EditIdAllocator; readonly nextKey: () => string },
  ): { readonly root: SvgElement; readonly keys: readonly string[] }
  {
    let current = root;
    const pieces: string[] = [];

    for (const key of EditTree.topmost(root, keys)) {
      const located = EditTree.locate(current, key);
      const contours = located === undefined ? [] : EditPathConversion.contoursOf(current, key);

      if (located === undefined || contours.length < 2) {
        pieces.push(key);
        continue;
      }

      const [first, ...rest] = contours;
      const head = ShapePathConverter.toPathElement(located.node, first === undefined ? [] : [first]);
      current = EditTreeMutation.replace(current, located.path, head);
      pieces.push(key);

      for (const [offset, contour] of rest.entries()) {
        const piece = EditCloner.clone(ShapePathConverter.toPathElement(head, [contour]), input);
        current = EditTreeMutation.insert(current, located.path.slice(0, -1), EditTreeMutation.last(located.path) + 1 + offset, piece);
        pieces.push(EditTree.keyOf(piece) ?? "");
      }
    }

    return { root: current, keys: pieces };
  }
}
