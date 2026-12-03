import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { PATH_POINT_EPSILON } from "../Config/EditingConfig";
import type { PathContour } from "../Interfaces/PathContour";
import type { PathNode } from "../Interfaces/PathNode";
import type { PathNodeRef } from "../Interfaces/PathNodeRef";
import type { PathSegmentRef } from "../Interfaces/PathSegmentRef";
import { CubicBezier } from "./CubicBezier";
import { PathModel } from "./PathModel";
import { PathNodeTyping } from "./PathNodeTyping";

export class PathNodeTopology
{
  static insertNodes(contours: readonly PathContour[], refs: readonly PathNodeRef[]): readonly PathContour[]
  {
    const segments = PathNodeTopology.selectedSegments(contours, refs, true);

    return contours.map((contour, contourIndex) => {
      const splits = segments.filter((segment) => segment.contour === contourIndex);

      return splits.length === 0 ? contour : PathNodeTopology.splitSegments(contour, splits);
    });
  }

  static deleteNodes(contours: readonly PathContour[], refs: readonly PathNodeRef[]): readonly PathContour[]
  {
    return contours
      .map((contour, contourIndex) => ({ ...contour, nodes: contour.nodes.filter((_, index) => !refs.some((ref) => ref.contour === contourIndex && ref.node === index)) }))
      .filter((contour) => contour.nodes.length > 1);
  }

  static breakAt(contours: readonly PathContour[], refs: readonly PathNodeRef[]): readonly PathContour[]
  {
    let result = [...contours];

    for (const ref of [...refs].sort((left, right) => right.contour - left.contour || right.node - left.node)) {
      const contour = result[ref.contour];

      if (contour === undefined || contour.nodes[ref.node] === undefined) {
        continue;
      }

      result = [...result.slice(0, ref.contour), ...PathNodeTopology.breakContour(contour, ref.node), ...result.slice(ref.contour + 1)];
    }

    return result;
  }

  static join(contours: readonly PathContour[], refs: readonly PathNodeRef[]): readonly PathContour[]
  {
    const ends = refs.filter((ref) => PathNodeTopology.isEndpoint(contours, ref));
    const [first, second] = ends;

    if (ends.length !== 2 || first === undefined || second === undefined) {
      return contours;
    }

    if (first.contour === second.contour) {
      return contours.map((contour, index) => (index === first.contour ? PathNodeTopology.closeContour(contour) : contour));
    }

    const a = PathNodeTopology.orient(contours[first.contour], first.node, "end");
    const b = PathNodeTopology.orient(contours[second.contour], second.node, "start");

    if (a === null || b === null) {
      return contours;
    }

    const merged = PathNodeTopology.concatenate(a, b);

    return [...contours.filter((_, index) => index !== first.contour && index !== second.contour), merged];
  }

  static segmentsToLines(contours: readonly PathContour[], refs: readonly PathNodeRef[]): readonly PathContour[]
  {
    return PathNodeTopology.mapSegments(contours, refs, (from, to) => ({ from: { ...from, out: null }, to: { ...to, in: null } }));
  }

  static segmentsToCurves(contours: readonly PathContour[], refs: readonly PathNodeRef[]): readonly PathContour[]
  {
    return PathNodeTopology.mapSegments(contours, refs, (from, to) => {
      if (from.out !== null || to.in !== null) {
        return { from, to };
      }

      return { from: { ...from, out: CubicBezier.lerp(from.point, to.point, 1 / 3) }, to: { ...to, in: CubicBezier.lerp(from.point, to.point, 2 / 3) } };
    });
  }

  static isEndpoint(contours: readonly PathContour[], ref: PathNodeRef): boolean
  {
    const contour = contours[ref.contour];

    return contour !== undefined && !contour.closed && (ref.node === 0 || ref.node === contour.nodes.length - 1);
  }

  private static splitSegments(contour: PathContour, splits: readonly PathSegmentRef[]): PathContour
  {
    const updated = [...contour.nodes];
    const inserted = new Map<number, PathNode>();

    for (const segment of splits) {
      const from = updated[segment.from];
      const to = updated[segment.to];

      if (from === undefined || to === undefined) {
        continue;
      }

      if (from.out === null && to.in === null) {
        inserted.set(segment.from, { point: CubicBezier.lerp(from.point, to.point, 0.5), in: null, out: null, type: "cusp" });
        continue;
      }

      const halves = CubicBezier.split(from.point, from.out ?? from.point, to.in ?? to.point, to.point, 0.5);
      updated[segment.from] = { ...from, out: halves.left[0] };
      updated[segment.to] = { ...(updated[segment.to] ?? to), in: halves.right[1] };
      inserted.set(segment.from, { point: halves.point, in: halves.left[1], out: halves.right[0], type: "smooth" });
    }

    const nodes = updated.flatMap((node, index) => {
      const extra = inserted.get(index);

      return extra === undefined ? [node] : [node, extra];
    });

    return { ...contour, nodes };
  }

  private static selectedSegments(contours: readonly PathContour[], refs: readonly PathNodeRef[], fallBackToOutgoing: boolean): readonly PathSegmentRef[]
  {
    const segments: PathSegmentRef[] = [];

    for (const [contourIndex, contour] of contours.entries()) {
      const count = contour.nodes.length;
      const selected = new Set(refs.filter((ref) => ref.contour === contourIndex).map((ref) => ref.node));
      const last = contour.closed ? count : count - 1;

      for (let from = 0; from < last; from += 1) {
        const to = (from + 1) % count;

        if (selected.has(from) && selected.has(to)) {
          segments.push({ contour: contourIndex, from, to });
        }
      }

      if (fallBackToOutgoing && selected.size === 1) {
        const [only] = [...selected];

        if (only !== undefined && (contour.closed || only < count - 1) && !segments.some((segment) => segment.contour === contourIndex)) {
          segments.push({ contour: contourIndex, from: only, to: (only + 1) % count });
        }
      }
    }

    return segments;
  }

  private static mapSegments(
    contours: readonly PathContour[],
    refs: readonly PathNodeRef[],
    map: (from: PathNode, to: PathNode) => { readonly from: PathNode; readonly to: PathNode },
  ): readonly PathContour[]
  {
    const segments = PathNodeTopology.selectedSegments(contours, refs, false);

    return contours.map((contour, contourIndex) => {
      const nodes = [...contour.nodes];

      for (const segment of segments.filter((entry) => entry.contour === contourIndex)) {
        const from = nodes[segment.from];
        const to = nodes[segment.to];

        if (from === undefined || to === undefined) {
          continue;
        }

        const mapped = map(from, to);
        nodes[segment.from] = { ...mapped.from, type: PathNodeTyping.infer(mapped.from) };
        nodes[segment.to] = { ...mapped.to, type: PathNodeTyping.infer(mapped.to) };
      }

      return { ...contour, nodes };
    });
  }

  private static breakContour(contour: PathContour, index: number): readonly PathContour[]
  {
    const node = contour.nodes[index];

    if (node === undefined) {
      return [contour];
    }

    if (contour.closed) {
      const rotated = [...contour.nodes.slice(index), ...contour.nodes.slice(0, index)];

      return [{ closed: false, nodes: [{ ...node, in: null, type: "cusp" }, ...rotated.slice(1), { ...node, out: null, type: "cusp" }] }];
    }

    if (index === 0 || index === contour.nodes.length - 1) {
      return [contour];
    }

    return [
      { closed: false, nodes: [...contour.nodes.slice(0, index), { ...node, out: null, type: "cusp" }] },
      { closed: false, nodes: [{ ...node, in: null, type: "cusp" }, ...contour.nodes.slice(index + 1)] },
    ];
  }

  private static closeContour(contour: PathContour): PathContour
  {
    const first = contour.nodes[0];
    const last = contour.nodes[contour.nodes.length - 1];

    if (first === undefined || last === undefined || contour.nodes.length < 2) {
      return contour;
    }

    if (PathNodeTopology.same(first.point, last.point)) {
      return { closed: true, nodes: [{ ...first, in: last.in }, ...contour.nodes.slice(1, -1)] };
    }

    return { closed: true, nodes: contour.nodes };
  }

  private static orient(contour: PathContour | undefined, index: number, end: "start" | "end"): PathContour | null
  {
    if (contour === undefined) {
      return null;
    }

    const atStart = index === 0;
    const wantStart = end === "start";

    return atStart === wantStart ? contour : PathModel.reverse(contour);
  }

  private static concatenate(first: PathContour, second: PathContour): PathContour
  {
    const tail = first.nodes[first.nodes.length - 1];
    const head = second.nodes[0];

    if (tail !== undefined && head !== undefined && PathNodeTopology.same(tail.point, head.point)) {
      const joined: PathNode = { ...tail, out: head.out, type: "cusp" };

      return { closed: false, nodes: [...first.nodes.slice(0, -1), joined, ...second.nodes.slice(1)] };
    }

    return { closed: false, nodes: [...first.nodes, ...second.nodes] };
  }

  private static same(left: Point, right: Point): boolean
  {
    return CubicBezier.distance(left, right) < PATH_POINT_EPSILON * 1000;
  }
}
