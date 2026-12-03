import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";
import { DEFAULT_NUMERIC_PRECISION } from "../Config/BoundsDefaults";
import { CANONICAL_BOUNDS_SEMANTICS } from "../Config/BoundsSemantics";
import { IDENTITY_MATRIX } from "../Config/MatrixDefaults";
import type { BoundsMeasurement } from "../Interfaces/BoundsMeasurement";
import type { BoundsOptions } from "../Interfaces/BoundsOptions";
import type { BoundsSemantics } from "../Interfaces/BoundsSemantics";
import type { CompactBoundsSummary } from "../Interfaces/CompactBoundsSummary";
import type { Matrix2D } from "../Interfaces/Matrix2D";
import type { Point } from "../Interfaces/Point";
import type { Rect } from "../Interfaces/Rect";
import type { SelectionBoundsOptions } from "../Interfaces/SelectionBoundsOptions";
import { AffineMatrix } from "./AffineMatrix";
import { GeometryNumber } from "./GeometryNumber";
import { SvgShapeGeometry } from "./SvgShapeGeometry";
import { SvgTransformAttribute } from "./SvgTransformAttribute";

export class BoundsMeasure
{
  static localToRootMatrix(tree: SvgTree, path: ChildPath): Matrix2D
  {
    let matrix = SvgTransformAttribute.elementTransform(tree.root);
    let node: SvgNode = tree.root;

    for (const index of path) {
      if (!SvgNavigation.isElement(node)) {
        throw new RangeError("local path crosses a non-element node");
      }

      node = node.children[index]!;

      if (!SvgNavigation.isElement(node)) {
        throw new RangeError("local path must identify an element");
      }

      matrix = AffineMatrix.multiply(matrix, SvgTransformAttribute.elementTransform(node));
    }

    return matrix;
  }

  static union(rects: readonly (Rect | null)[]): Rect | null
  {
    const present = rects.filter((rect): rect is Rect => rect !== null);

    if (present.length === 0) {
      return null;
    }

    const minX = Math.min(...present.map((rect) => rect.x));
    const minY = Math.min(...present.map((rect) => rect.y));
    const maxX = Math.max(...present.map((rect) => rect.x + rect.width));
    const maxY = Math.max(...present.map((rect) => rect.y + rect.height));

    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  static fitForExport(bounds: Rect, padding = 0): Rect
  {
    GeometryNumber.assertFinite(padding, "padding");

    if (padding < 0) {
      throw new RangeError("padding must be non-negative");
    }

    return {
      x: bounds.x - padding,
      y: bounds.y - padding,
      width: bounds.width + padding * 2,
      height: bounds.height + padding * 2,
    };
  }

  static normalizeSelectionPaths(paths: readonly ChildPath[]): readonly ChildPath[]
  {
    const unique = paths.filter((path, index) => paths.findIndex((candidate) => BoundsMeasure.samePath(candidate, path)) === index);

    return unique.filter((path) => !unique.some((candidate) => candidate !== path && BoundsMeasure.isStrictAncestor(candidate, path)));
  }

  static forPath(tree: SvgTree, path: ChildPath, options: BoundsOptions = {}): BoundsMeasurement
  {
    const node = SvgNavigation.nodeAt(tree, path);

    if (!SvgNavigation.isElement(node)) {
      throw new RangeError("bounds path must identify an element");
    }

    const parentMatrix = BoundsMeasure.parentToRootMatrix(tree, path);
    const bounds = BoundsMeasure.collectElementBounds(node, parentMatrix, options);

    return { bounds, semantics: BoundsMeasure.canonicalSemantics(options) };
  }

  static ownCenter(tree: SvgTree, path: ChildPath): Point | null
  {
    const node = SvgNavigation.nodeAt(tree, path);

    if (!SvgNavigation.isElement(node)) {
      return null;
    }

    let local: Rect | null;

    try {
      local = BoundsMeasure.collectElementBounds(node, AffineMatrix.invert(SvgTransformAttribute.elementTransform(node)), {});
    } catch {
      return null;
    }

    if (local === null) {
      return null;
    }

    return AffineMatrix.transformPoint(BoundsMeasure.localToRootMatrix(tree, path), { x: local.x + local.width / 2, y: local.y + local.height / 2 });
  }

  static forSelection(tree: SvgTree, options: SelectionBoundsOptions): BoundsMeasurement
  {
    const paths = BoundsMeasure.normalizeSelectionPaths(options.paths);
    const bounds = BoundsMeasure.union(paths.map((path) => BoundsMeasure.forPath(tree, path, options).bounds));

    return { bounds, semantics: BoundsMeasure.canonicalSemantics(options) };
  }

  static summarize(bounds: Rect | null, precision = DEFAULT_NUMERIC_PRECISION): CompactBoundsSummary | null
  {
    if (bounds === null) {
      return null;
    }

    if (!Number.isInteger(precision) || precision < 0 || precision > 12) {
      throw new RangeError("precision must be an integer between 0 and 12");
    }

    return {
      x: GeometryNumber.round(bounds.x, precision),
      y: GeometryNumber.round(bounds.y, precision),
      width: GeometryNumber.round(bounds.width, precision),
      height: GeometryNumber.round(bounds.height, precision),
    };
  }

  private static parentToRootMatrix(tree: SvgTree, path: ChildPath): Matrix2D
  {
    if (path.length === 0) {
      return IDENTITY_MATRIX;
    }

    let matrix = SvgTransformAttribute.elementTransform(tree.root);
    let node: SvgNode = tree.root;

    for (const index of path.slice(0, -1)) {
      if (!SvgNavigation.isElement(node)) {
        throw new RangeError("bounds path crosses a non-element node");
      }

      node = node.children[index]!;

      if (!SvgNavigation.isElement(node)) {
        throw new RangeError("bounds path must identify an element");
      }

      matrix = AffineMatrix.multiply(matrix, SvgTransformAttribute.elementTransform(node));
    }

    return matrix;
  }

  private static collectElementBounds(node: SvgElement, parentMatrix: Matrix2D, options: BoundsOptions): Rect | null
  {
    if (!SvgShapeGeometry.isRendered(node)) {
      return null;
    }

    if (node.name === "defs" || node.name === "symbol") {
      return null;
    }

    const matrix = AffineMatrix.multiply(parentMatrix, SvgTransformAttribute.elementTransform(node));
    const ownBounds = SvgShapeGeometry.primitiveBounds(node, options);
    const childBounds = BoundsMeasure.union(node.children.filter((child) => SvgNavigation.isElement(child)).map((child) => BoundsMeasure.collectElementBounds(child, matrix, options)));

    return BoundsMeasure.union([ownBounds === null ? null : SvgShapeGeometry.transformRect(ownBounds, matrix), childBounds]);
  }

  private static canonicalSemantics(options: BoundsOptions): BoundsSemantics
  {
    if (options.includeStroke === false) {
      return {
        ...CANONICAL_BOUNDS_SEMANTICS,
        includes: { ...CANONICAL_BOUNDS_SEMANTICS.includes, stroke: false },
      };
    }

    return CANONICAL_BOUNDS_SEMANTICS;
  }

  private static isStrictAncestor(ancestor: ChildPath, descendant: ChildPath): boolean
  {
    return (
      ancestor.length < descendant.length
      && ancestor.every((value, index) => value === descendant[index])
    );
  }

  private static samePath(left: ChildPath, right: ChildPath): boolean
  {
    return left.length === right.length && left.every((value, index) => value === right[index]);
  }
}
