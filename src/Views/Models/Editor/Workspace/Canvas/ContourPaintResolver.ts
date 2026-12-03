import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";
import { SvgShapeGeometry } from "@/Domain/Geometry/Models/SvgShapeGeometry";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { ContourPaint } from "./Interfaces/ContourPaint";

export class ContourPaintResolver
{
  static inherit(parent: ContourPaint, node: SvgElement): ContourPaint
  {
    const width = ContourPaintResolver.own(node, "stroke-width");

    return {
      fill: ContourPaintResolver.own(node, "fill") ?? parent.fill,
      stroke: ContourPaintResolver.own(node, "stroke") ?? parent.stroke,
      strokeWidth: width === undefined ? parent.strokeWidth : Math.max(0, GeometryNumber.read(width, parent.strokeWidth)),
    };
  }

  static isFilled(paint: ContourPaint): boolean
  {
    return ContourPaintResolver.paints(paint.fill);
  }

  static isStroked(paint: ContourPaint): boolean
  {
    return ContourPaintResolver.paints(paint.stroke) && paint.strokeWidth > 0;
  }

  private static own(node: SvgElement, property: string): string | undefined
  {
    const value = SvgShapeGeometry.presentationValue(node, property);

    if (value === undefined || value.length === 0 || value === "inherit") {
      return undefined;
    }

    return value;
  }

  private static paints(value: string): boolean
  {
    return value !== "none" && value !== "transparent";
  }
}
