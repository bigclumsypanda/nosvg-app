import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";
import { SvgTransformAttribute } from "@/Domain/Geometry/Models/SvgTransformAttribute";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { EDIT_COORDINATE_PRECISION } from "../Config/EditingConfig";

export class EditMatrices
{
  static elementToFrame(root: SvgElement, path: ChildPath, base: Matrix2D): Matrix2D
  {
    return AffineMatrix.multiply(EditMatrices.parentToFrame(root, path, base), EditMatrices.own(EditMatrices.nodeAt(root, path)));
  }

  static parentToFrame(root: SvgElement, path: ChildPath, base: Matrix2D): Matrix2D
  {
    let matrix = AffineMatrix.multiply(base, EditMatrices.own(root));
    let node = root;

    for (const index of path.slice(0, -1)) {
      const child = node.children[index];

      if (child === undefined || child.kind !== "element") {
        break;
      }

      node = child;
      matrix = AffineMatrix.multiply(matrix, EditMatrices.own(node));
    }

    return path.length === 0 ? base : matrix;
  }

  static withFrameDelta(node: SvgElement, parentToFrame: Matrix2D, delta: Matrix2D): Matrix2D
  {
    const inParent = AffineMatrix.multiply(AffineMatrix.multiply(AffineMatrix.invert(parentToFrame), delta), parentToFrame);

    return AffineMatrix.multiply(inParent, EditMatrices.own(node));
  }

  static own(node: SvgElement): Matrix2D
  {
    try {
      return SvgTransformAttribute.elementTransform(node);
    } catch {
      return AffineMatrix.IDENTITY;
    }
  }

  static format(matrix: Matrix2D): string | null
  {
    const precision = EDIT_COORDINATE_PRECISION + 2;
    const round = (value: number): number => GeometryNumber.round(value, precision);
    const isTranslation = round(matrix.a) === 1 && round(matrix.b) === 0 && round(matrix.c) === 0 && round(matrix.d) === 1;

    if (!isTranslation) {
      return AffineMatrix.serialize(matrix, precision);
    }

    const x = GeometryNumber.format(matrix.e, EDIT_COORDINATE_PRECISION);
    const y = GeometryNumber.format(matrix.f, EDIT_COORDINATE_PRECISION);

    if (x === "0" && y === "0") {
      return null;
    }

    return `translate(${x} ${y})`;
  }

  static scaleAround(factor: Point, pivot: Point): Matrix2D
  {
    const toOrigin = AffineMatrix.translation({ x: -pivot.x, y: -pivot.y });
    const back = AffineMatrix.translation(pivot);

    return AffineMatrix.multiply(back, AffineMatrix.multiply(AffineMatrix.scale(factor), toOrigin));
  }

  static rotateAround(degrees: number, pivot: Point): Matrix2D
  {
    return SvgTransformAttribute.aroundPoint(AffineMatrix.rotation(degrees), pivot);
  }

  private static nodeAt(root: SvgElement, path: ChildPath): SvgElement
  {
    let node = root;

    for (const index of path) {
      const child = node.children[index];

      if (child === undefined || child.kind !== "element") {
        return node;
      }

      node = child;
    }

    return node;
  }
}
