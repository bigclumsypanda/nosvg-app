import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { PATH_SEGMENT_CONFIG } from "../Config/EditingConfig";
import type { PathContour } from "../Interfaces/PathContour";
import type { PathNodeRef } from "../Interfaces/PathNodeRef";
import type { PathSegmentRef } from "../Interfaces/PathSegmentRef";
import { CubicBezier } from "./CubicBezier";
import { PathNodeEditing } from "./PathNodeEditing";
import { PathSegmentLocator } from "./PathSegmentLocator";

export class PathSegmentEditing
{
  static drag(contours: readonly PathContour[], segment: PathSegmentRef, input: { readonly t: number; readonly delta: Point }): readonly PathContour[]
  {
    const controls = PathSegmentLocator.controls(contours, segment);

    if (controls === null) {
      return contours;
    }

    const edge = PATH_SEGMENT_CONFIG.dragEdge;
    const t = Math.min(1 - edge, Math.max(edge, input.t));
    const straight = controls[1] === controls[0] && controls[2] === controls[3];
    const start = straight ? CubicBezier.lerp(controls[0], controls[3], 1 / 3) : controls[1];
    const end = straight ? CubicBezier.lerp(controls[0], controls[3], 2 / 3) : controls[2];
    const weight = PathSegmentEditing.weight(t);
    const firstShare = (1 - weight) / (3 * t * (1 - t) * (1 - t));
    const secondShare = weight / (3 * t * t * (1 - t));
    const fromRef: PathNodeRef = { contour: segment.contour, node: segment.from };
    const toRef: PathNodeRef = { contour: segment.contour, node: segment.to };

    const withHandles = PathSegmentEditing.withHandles(contours, segment, { start, end });
    const movedStart = PathNodeEditing.moveHandle(withHandles, fromRef, { side: "out", point: PathNodeEditing.add(start, PathNodeEditing.scale(input.delta, firstShare)) });

    return PathNodeEditing.moveHandle(movedStart, toRef, { side: "in", point: PathNodeEditing.add(end, PathNodeEditing.scale(input.delta, secondShare)) });
  }

  static insertAt(contours: readonly PathContour[], segment: PathSegmentRef, t: number): { readonly contours: readonly PathContour[]; readonly node: PathNodeRef }
  {
    const contour = contours[segment.contour];
    const from = contour?.nodes[segment.from];
    const to = contour?.nodes[segment.to];

    if (contour === undefined || from === undefined || to === undefined) {
      return { contours, node: { contour: segment.contour, node: segment.from } };
    }

    const straight = from.out === null && to.in === null;
    const halves = CubicBezier.split(from.point, from.out ?? from.point, to.in ?? to.point, to.point, t);
    const nodes = [...contour.nodes];

    if (straight) {
      nodes.splice(segment.from + 1, 0, { point: halves.point, in: null, out: null, type: "cusp" });
    } else {
      nodes[segment.from] = { ...from, out: halves.left[0] };
      nodes[segment.to] = { ...to, in: halves.right[1] };
      nodes.splice(segment.from + 1, 0, { point: halves.point, in: halves.left[1], out: halves.right[0], type: "smooth" });
    }

    const updated = contours.map((entry, index) => (index === segment.contour ? { ...entry, nodes } : entry));

    return { contours: updated, node: { contour: segment.contour, node: segment.from + 1 } };
  }

  private static weight(t: number): number
  {
    if (t <= 1 / 6) {
      return 0;
    }

    if (t <= 0.5) {
      return Math.pow((6 * t - 1) / 2, 3) / 2;
    }

    if (t <= 5 / 6) {
      return (1 - Math.pow((6 * (1 - t) - 1) / 2, 3)) / 2 + 0.5;
    }

    return 1;
  }

  private static withHandles(contours: readonly PathContour[], segment: PathSegmentRef, handles: { readonly start: Point; readonly end: Point }): readonly PathContour[]
  {
    return contours.map((contour, index) => {
      if (index !== segment.contour) {
        return contour;
      }

      const nodes = contour.nodes.map((node, nodeIndex) => {
        if (nodeIndex === segment.from) {
          return { ...node, out: node.out ?? handles.start };
        }

        return nodeIndex === segment.to ? { ...node, in: node.in ?? handles.end } : node;
      });

      return { ...contour, nodes };
    });
  }
}
