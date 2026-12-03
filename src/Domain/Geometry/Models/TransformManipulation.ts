import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { Matrix2D } from "../Interfaces/Matrix2D";
import type { Point } from "../Interfaces/Point";
import type { Rect } from "../Interfaces/Rect";
import type { TransformDelta } from "../Interfaces/TransformDelta";
import type { TransformSelection } from "../Interfaces/TransformSelection";
import type { TransformSelectionTarget } from "../Interfaces/TransformSelectionTarget";
import { AffineMatrix } from "./AffineMatrix";
import { BoundsMeasure } from "./BoundsMeasure";
import { GeometryNumber } from "./GeometryNumber";
import { SvgTransformAttribute } from "./SvgTransformAttribute";

export class TransformManipulation
{
  static selection(tree: SvgTree, targets: readonly TransformSelectionTarget[]): TransformSelection | null
  {
    if (targets.length === 0 || targets.some((target) => target.locked)) {
      return null;
    }

    const uniqueTargets = TransformManipulation.uniqueTargetsById(targets);
    const normalizedPaths = BoundsMeasure.normalizeSelectionPaths(uniqueTargets.map((target) => target.path));
    const normalizedTargets = normalizedPaths.map((path) => uniqueTargets.find((target) => TransformManipulation.samePath(target.path, path)));

    if (normalizedTargets.some((target) => target === undefined)) {
      return null;
    }

    let bounds: Rect | null;

    try {
      if (
        normalizedTargets.some((target) => target !== undefined && !TransformManipulation.isTransformTarget(tree, target))
      ) {
        return null;
      }

      bounds = BoundsMeasure.forSelection(tree, { paths: normalizedPaths }).bounds;
    } catch {
      return null;
    }

    if (bounds === null) {
      return null;
    }

    return {
      targets: normalizedTargets.filter((target): target is TransformSelectionTarget => target !== undefined),
      bounds,
      pivot: { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 },
    };
  }

  static operations(tree: SvgTree, selection: TransformSelection, delta: TransformDelta): readonly DocumentOperation[]
  {
    if (selection.targets.some((target) => target.locked)) {
      throw new RangeError("locked transform targets cannot be manipulated");
    }

    const rootDelta = TransformManipulation.createRootDelta(selection, delta);

    return selection.targets.map((target) => {
      const node = SvgNavigation.nodeAt(tree, target.path);

      if (!SvgNavigation.isElement(node)) {
        throw new RangeError(`transform target '${target.id}' no longer identifies an element`);
      }

      const parentPath = target.path.slice(0, -1);
      const parentToRoot = BoundsMeasure.localToRootMatrix(tree, parentPath);
      const currentLocal = SvgTransformAttribute.elementTransform(node);
      const nextLocal = AffineMatrix.multiply(AffineMatrix.invert(parentToRoot), AffineMatrix.multiply(rootDelta, AffineMatrix.multiply(parentToRoot, currentLocal)));
      const origin = SvgTransformAttribute.origin(node);
      const attributeMatrix = origin === null ? nextLocal : SvgTransformAttribute.aroundPoint(nextLocal, { x: -origin.x, y: -origin.y });

      return {
        type: "set_transform",
        targetId: target.id,
        transform: AffineMatrix.serialize(attributeMatrix),
      };
    });
  }

  private static isTransformTarget(tree: SvgTree, target: TransformSelectionTarget): boolean
  {
    const node = SvgNavigation.nodeAt(tree, target.path);

    return SvgNavigation.isElement(node) && SvgNavigation.getAttribute(node, "data-nosvg-id") === target.id;
  }

  private static createRootDelta(selection: TransformSelection, delta: TransformDelta): Matrix2D
  {
    const pivot = delta.pivot ?? selection.pivot;
    GeometryNumber.assertFinitePoint(pivot, "pivot");
    const scale = TransformManipulation.normalizedScale(delta.scale, delta.preserveAspectRatio === true);
    const rotation = delta.rotation ?? 0;

    if (!Number.isFinite(rotation)) {
      throw new RangeError("rotation must be finite");
    }

    let aroundPivot = AffineMatrix.IDENTITY;

    if (scale !== null) {
      aroundPivot = AffineMatrix.multiply(aroundPivot, AffineMatrix.scale(scale));
    }

    if (rotation !== 0) {
      aroundPivot = AffineMatrix.multiply(aroundPivot, AffineMatrix.rotation(rotation));
    }

    const pivotDelta = AffineMatrix.multiply(AffineMatrix.translation(pivot), AffineMatrix.multiply(aroundPivot, AffineMatrix.translation({ x: -pivot.x, y: -pivot.y })));
    const translation = delta.translation ?? { x: 0, y: 0 };
    GeometryNumber.assertFinitePoint(translation, "translation");

    return AffineMatrix.multiply(AffineMatrix.translation(translation), pivotDelta);
  }

  private static normalizedScale(scale: Point | undefined, preserveAspectRatio: boolean): Point | null
  {
    if (scale === undefined) {
      return null;
    }

    if (!Number.isFinite(scale.x) || !Number.isFinite(scale.y)) {
      throw new RangeError("scale values must be finite");
    }

    if (!preserveAspectRatio) {
      return scale;
    }

    const magnitude = (Math.abs(scale.x) + Math.abs(scale.y)) / 2;
    const sign = scale.x === 0 ? 1 : Math.sign(scale.x);

    return { x: sign * magnitude, y: sign * magnitude };
  }

  private static uniqueTargetsById(targets: readonly TransformSelectionTarget[]): readonly TransformSelectionTarget[]
  {
    const ids = new Set<string>();

    return targets.filter((target) => {
      if (ids.has(target.id)) {
        return false;
      }

      ids.add(target.id);

      return true;
    });
  }

  private static samePath(left: ChildPath, right: ChildPath): boolean
  {
    return left.length === right.length && left.every((value, index) => value === right[index]);
  }
}
