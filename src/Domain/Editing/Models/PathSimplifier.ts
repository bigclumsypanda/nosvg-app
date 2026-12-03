import fitCurve from "fit-curve";

import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { PATH_SIMPLIFY_CONFIG } from "../Config/EditingConfig";
import type { PathContour } from "../Interfaces/PathContour";
import type { PathNode } from "../Interfaces/PathNode";
import { PathFlattener } from "./PathFlattener";
import { PathModel } from "./PathModel";
import { PathNodeEditing } from "./PathNodeEditing";
import { PathNodeTyping } from "./PathNodeTyping";

export class PathSimplifier
{
  static simplify(contours: readonly PathContour[]): readonly PathContour[]
  {
    const bounds = PathModel.bounds(contours);

    if (bounds === null) {
      return contours;
    }

    const tolerance = Math.max(Math.hypot(bounds.width, bounds.height) * PATH_SIMPLIFY_CONFIG.relativeTolerance, PATH_SIMPLIFY_CONFIG.minimumTolerance);

    return contours.map((contour) => PathSimplifier.fitContour(contour, tolerance));
  }

  static simplifyWithin(contours: readonly PathContour[], tolerance: number): readonly PathContour[]
  {
    return contours.map((contour) => PathSimplifier.fitContour(contour, Math.max(tolerance, PATH_SIMPLIFY_CONFIG.minimumTolerance)));
  }

  static fitPoints(points: readonly Point[], tolerance: number, closed: boolean): PathContour | null
  {
    if (points.length < 2) {
      return null;
    }

    const curves = fitCurve(points.map((point) => [point.x, point.y]), tolerance * tolerance);
    const nodes: PathNode[] = [];

    for (const [start, c1, c2, end] of curves) {
      const last = nodes[nodes.length - 1];

      if (last === undefined) {
        nodes.push({ point: { x: start[0], y: start[1] }, in: null, out: { x: c1[0], y: c1[1] }, type: "cusp" });
      } else {
        nodes[nodes.length - 1] = { ...last, out: { x: c1[0], y: c1[1] } };
      }

      nodes.push({ point: { x: end[0], y: end[1] }, in: { x: c2[0], y: c2[1] }, out: null, type: "cusp" });
    }

    const typed = nodes.map((node) => ({ ...node, type: PathNodeTyping.infer(node) }));

    if (!closed || typed.length < 3) {
      return { closed, nodes: typed };
    }

    const first = typed[0];
    const last = typed[typed.length - 1];

    if (first === undefined || last === undefined) {
      return { closed, nodes: typed };
    }

    return PathSimplifier.smoothSeam({ closed: true, nodes: [{ ...first, in: last.in }, ...typed.slice(1, -1)] });
  }

  private static smoothSeam(contour: PathContour): PathContour
  {
    const seam = contour.nodes[0];
    const incoming = seam?.in === null || seam === undefined ? null : PathNodeEditing.unit(PathNodeEditing.subtract(seam.point, seam.in));
    const outgoing = seam?.out === null || seam === undefined ? null : PathNodeEditing.unit(PathNodeEditing.subtract(seam.out, seam.point));

    if (incoming === null || outgoing === null) {
      return contour;
    }

    const alignment = incoming.x * outgoing.x + incoming.y * outgoing.y;

    return alignment < Math.cos((PATH_SIMPLIFY_CONFIG.seamCornerDegrees * Math.PI) / 180) ? contour : PathNodeEditing.setType([contour], [{ contour: 0, node: 0 }], "smooth")[0] ?? contour;
  }

  private static fitContour(contour: PathContour, tolerance: number): PathContour
  {
    const points = PathFlattener.flatten(contour, PATH_SIMPLIFY_CONFIG.curveSamples);

    if (points.length < 3) {
      return contour;
    }

    return PathSimplifier.fitPoints(points, tolerance, contour.closed) ?? contour;
  }
}
