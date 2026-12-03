import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { DRAWING_GEOMETRY_CONFIG } from "../Config/DrawingGeometryConfig";
import type { DrawingStroke } from "../Interfaces/DrawingStroke";

export class StrokeFilterDefs
{
  static build(input: { readonly layerId: string; readonly strokes: readonly DrawingStroke[] }): SvgElement | null
  {
    const radii = StrokeFilterDefs.radii(input.strokes);

    if (radii.length === 0) {
      return null;
    }

    return {
      kind: "element",
      name: "defs",
      attrs: [],
      children: radii.map((radius) => StrokeFilterDefs.filter(input.layerId, radius)),
    };
  }

  static referenceFor(layerId: string, stroke: DrawingStroke): string | null
  {
    const radius = StrokeFilterDefs.normalize(stroke.paint.softness);

    return radius === null ? null : `url(#${StrokeFilterDefs.filterId(layerId, radius)})`;
  }

  private static radii(strokes: readonly DrawingStroke[]): readonly number[]
  {
    const radii = new Set<number>();

    for (const stroke of strokes) {
      const radius = StrokeFilterDefs.normalize(stroke.paint.softness);

      if (radius !== null) {
        radii.add(radius);
      }
    }

    return [...radii].sort((left, right) => left - right);
  }

  private static filter(layerId: string, radius: number): SvgElement
  {
    return {
      kind: "element",
      name: "filter",
      attrs: [
        ["id", StrokeFilterDefs.filterId(layerId, radius)],
        // The default filter region clips at 110% of the bbox, which would cut a wide blur off at the edges.
        ["x", "-50%"],
        ["y", "-50%"],
        ["width", "200%"],
        ["height", "200%"],
      ],
      children: [{ kind: "element", name: "feGaussianBlur", attrs: [["stdDeviation", String(radius)]], children: [] }],
    };
  }

  private static filterId(layerId: string, radius: number): string
  {
    return `${layerId}-soft-${String(radius).replace(".", "-")}`;
  }

  private static normalize(softness: number): number | null
  {
    if (!Number.isFinite(softness) || softness <= 0) {
      return null;
    }

    return GeometryNumber.round(softness, DRAWING_GEOMETRY_CONFIG.coordinatePrecision);
  }
}
