import { Clipper, EndType, FillRule, JoinType } from "clipper2-ts";
import type { PathD } from "clipper2-ts";

import { PATH_OFFSET_CONFIG } from "../Config/EditingConfig";
import type { PathContour } from "../Interfaces/PathContour";
import { PathFlattener } from "./PathFlattener";
import { PathModel } from "./PathModel";
import { PathSimplifier } from "./PathSimplifier";

export class PathOffset
{
  static offset(d: string, distance: number, evenOdd: boolean): string
  {
    const config = PATH_OFFSET_CONFIG;
    const moved = Clipper.inflatePathsD(PathOffset.filled(d, evenOdd), distance, JoinType.Round, EndType.Polygon, 2, config.precision);
    const contours: PathContour[] = [];

    for (const polygon of moved) {
      if (Math.abs(Clipper.areaD(polygon)) < config.minimumArea) {
        continue;
      }

      const contour = PathSimplifier.fitPoints(
        PathFlattener.flatten({ closed: true, nodes: polygon.map((point) => ({ point, in: null, out: null, type: "cusp" })) }, 1, config.sampleStep),
        config.fitTolerance,
        true,
      );

      if (contour !== null) {
        contours.push(contour);
      }
    }

    return contours.length === 0 ? "" : PathModel.serialize(contours);
  }

  static width(d: string, evenOdd: boolean): number | null
  {
    const filled = PathOffset.filled(d, evenOdd);
    const area = Math.abs(Clipper.areaPathsD(filled));

    const edges = filled.reduce((sum, polygon) =>
      sum + polygon.reduce((length, point, index) => {
        const next = polygon[(index + 1) % polygon.length] ?? point;

        return length + Math.hypot(next.x - point.x, next.y - point.y);
      }, 0), 0);

    return edges > 0 && area > 0 ? (2 * area) / edges : null;
  }

  private static filled(d: string, evenOdd: boolean): PathD[]
  {
    const polygons = PathModel.parse(d).map((contour): PathD => PathFlattener.flatten(contour, PATH_OFFSET_CONFIG.curveSamples).map((point) => ({ x: point.x, y: point.y })));

    return Clipper.unionD(polygons.filter((polygon) => polygon.length >= 3), evenOdd ? FillRule.EvenOdd : FillRule.NonZero);
  }
}
