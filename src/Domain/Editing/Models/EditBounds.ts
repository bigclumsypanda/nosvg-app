import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { SvgShapeGeometry } from "@/Domain/Geometry/Models/SvgShapeGeometry";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { EditTree } from "./EditTree";

export class EditBounds
{
  static of(root: SvgElement, key: string, base: Matrix2D): Rect | null
  {
    const located = EditTree.locate(root, key);

    if (located === undefined) {
      return null;
    }

    try {
      const { bounds } = BoundsMeasure.forPath({ root, trailing: "" }, located.path);

      return bounds === null ? null : SvgShapeGeometry.transformRect(bounds, base);
    } catch {
      return null;
    }
  }

  static union(root: SvgElement, keys: readonly string[], base: Matrix2D): Rect | null
  {
    return BoundsMeasure.union(keys.map((key) => EditBounds.of(root, key, base)));
  }
}
