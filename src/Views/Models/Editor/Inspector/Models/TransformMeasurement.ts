import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { SvgTransformAttribute } from "@/Domain/Geometry/Models/SvgTransformAttribute";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { GEOMETRY_EPSILON } from "../Config/GeometryEpsilon";
import type { TransformComponents } from "../Interfaces/TransformComponents";
import { InspectorNumberFormat } from "./InspectorNumberFormat";

export class TransformMeasurement
{
  static readComponents(tree: SvgTree, path: ChildPath): TransformComponents
  {
    const node = SvgNavigation.nodeAt(tree, path);

    if (!SvgNavigation.isElement(node)) {
      return { scaleX: 1, scaleY: 1, rotation: 0, compatible: false };
    }

    let matrix: Matrix2D;

    try {
      matrix = SvgTransformAttribute.parse(SvgNavigation.getAttribute(node, "transform"));
    } catch {
      return { scaleX: 1, scaleY: 1, rotation: 0, compatible: false };
    }

    const magnitudeX = Math.hypot(matrix.a, matrix.b);

    if (magnitudeX <= GEOMETRY_EPSILON) {
      return { scaleX: 0, scaleY: 0, rotation: 0, compatible: false };
    }

    const determinant = matrix.a * matrix.d - matrix.b * matrix.c;
    const signedScaleX = determinant < 0 && matrix.a < -GEOMETRY_EPSILON ? -magnitudeX : magnitudeX;
    const scaleY = determinant / signedScaleX;

    if (!Number.isFinite(scaleY) || Math.abs(scaleY) <= GEOMETRY_EPSILON) {
      return { scaleX: signedScaleX, scaleY: 0, rotation: 0, compatible: false };
    }

    const flip = signedScaleX < 0 ? -1 : 1;
    const rotation = TransformMeasurement.normalizeDegrees((Math.atan2(flip * matrix.b, flip * matrix.a) * 180) / Math.PI);
    const skew = (matrix.a * matrix.c + matrix.b * matrix.d) / (magnitudeX * Math.abs(scaleY));

    return {
      scaleX: signedScaleX,
      scaleY,
      rotation,
      compatible: Math.abs(skew) <= 1e-6,
    };
  }

  static readOpacity(tree: SvgTree, path: ChildPath): number
  {
    const node = SvgNavigation.nodeAt(tree, path);

    if (!SvgNavigation.isElement(node)) {
      return 1;
    }

    const value = InspectorNumberFormat.parseFinite(TransformMeasurement.presentationValue(node, "opacity") ?? "1");

    if (value === null) {
      return 1;
    }

    return Math.min(1, Math.max(0, value));
  }

  private static presentationValue(node: SvgElement, property: string): string | undefined
  {
    const attribute = SvgNavigation.getAttribute(node, property);

    if (attribute !== undefined) {
      return attribute.trim();
    }

    const style = SvgNavigation.getAttribute(node, "style");

    if (style === undefined) {
      return undefined;
    }

    for (const declaration of style.split(";")) {
      const separator = declaration.indexOf(":");

      if (separator > 0 && declaration.slice(0, separator).trim() === property) {
        return declaration.slice(separator + 1).trim();
      }
    }

    return undefined;
  }

  static normalizeDegrees(value: number): number
  {
    const normalized = ((((value + 180) % 360) + 360) % 360) - 180;

    return Math.abs(normalized) <= GEOMETRY_EPSILON ? 0 : normalized;
  }
}
