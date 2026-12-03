import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { AlignEdge } from "../Types/AlignEdge";
import type { FlipAxis } from "../Types/FlipAxis";
import { EditBounds } from "./EditBounds";
import { EditMatrices } from "./EditMatrices";
import { EditStructure } from "./EditStructure";
import { EditTree } from "./EditTree";
import { EditTreeMutation } from "./EditTreeMutation";

export class EditTransforms
{
  static apply(root: SvgElement, keys: readonly string[], input: { readonly delta: Matrix2D; readonly base: Matrix2D }): SvgElement
  {
    let current = root;

    for (const key of EditTree.topmost(root, keys)) {
      const located = EditTree.locate(current, key);

      if (located === undefined || located.path.length === 0) {
        continue;
      }

      const parentToFrame = EditMatrices.parentToFrame(current, located.path, input.base);
      const matrix = EditMatrices.withFrameDelta(located.node, parentToFrame, input.delta);
      current = EditTreeMutation.replace(current, located.path, EditStructure.withTransform(located.node, matrix));
    }

    return current;
  }

  static flip(root: SvgElement, keys: readonly string[], input: { readonly axis: FlipAxis; readonly base: Matrix2D }): SvgElement
  {
    const bounds = EditBounds.union(root, keys, input.base);

    if (bounds === null) {
      return root;
    }

    const factor = input.axis === "horizontal" ? { x: -1, y: 1 } : { x: 1, y: -1 };
    const pivot = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };

    return EditTransforms.apply(root, keys, { delta: EditMatrices.scaleAround(factor, pivot), base: input.base });
  }

  static align(root: SvgElement, keys: readonly string[], input: { readonly edge: AlignEdge; readonly base: Matrix2D; readonly reference: Rect }): SvgElement
  {
    const topmost = EditTree.topmost(root, keys);
    const target = topmost.length === 1 ? input.reference : EditBounds.union(root, topmost, input.base);

    if (target === null) {
      return root;
    }

    let current = root;

    for (const key of topmost) {
      const bounds = EditBounds.of(current, key, input.base);

      if (bounds === null) {
        continue;
      }

      const offset = EditTransforms.offset(bounds, target, input.edge);

      if (offset.x !== 0 || offset.y !== 0) {
        current = EditTransforms.apply(current, [key], { delta: AffineMatrix.translation(offset), base: input.base });
      }
    }

    return current;
  }

  private static offset(bounds: Rect, target: Rect, edge: AlignEdge): { readonly x: number; readonly y: number }
  {
    switch (edge) {
      case "left":
        return { x: target.x - bounds.x, y: 0 };

      case "center":
        return { x: target.x + target.width / 2 - (bounds.x + bounds.width / 2), y: 0 };

      case "right":
        return { x: target.x + target.width - (bounds.x + bounds.width), y: 0 };

      case "top":
        return { x: 0, y: target.y - bounds.y };

      case "middle":
        return { x: 0, y: target.y + target.height / 2 - (bounds.y + bounds.height / 2) };

      case "bottom":
        return { x: 0, y: target.y + target.height - (bounds.y + bounds.height) };
    }
  }
}
