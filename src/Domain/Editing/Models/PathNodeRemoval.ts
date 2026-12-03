import { fitCubic } from "fit-curve";

import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { PATH_SEGMENT_CONFIG } from "../Config/EditingConfig";
import type { PathContour } from "../Interfaces/PathContour";
import type { PathNode } from "../Interfaces/PathNode";
import type { PathNodeRef } from "../Interfaces/PathNodeRef";
import { CubicBezier } from "./CubicBezier";
import { PathNodeEditing } from "./PathNodeEditing";

export class PathNodeRemoval
{
  static removePreservingShape(contours: readonly PathContour[], refs: readonly PathNodeRef[]): readonly PathContour[]
  {
    return contours
      .map((contour, contourIndex) => {
        const deleted = new Set(refs.filter((ref) => ref.contour === contourIndex).map((ref) => ref.node));

        return deleted.size === 0 ? contour : PathNodeRemoval.removeFrom(contour, deleted);
      })
      .filter((contour) => contour.nodes.length > 1);
  }

  private static removeFrom(contour: PathContour, deleted: ReadonlySet<number>): PathContour
  {
    const count = contour.nodes.length;
    const survivors = contour.nodes.map((_, index) => index).filter((index) => !deleted.has(index));

    if (survivors.length < 2) {
      return { ...contour, nodes: [] };
    }

    const nodes = survivors.map((index) => contour.nodes[index]).filter((node): node is PathNode => node !== undefined);
    const pairs = contour.closed ? survivors.length : survivors.length - 1;

    for (let position = 0; position < pairs; position += 1) {
      const from = survivors[position] ?? 0;
      const to = survivors[(position + 1) % survivors.length] ?? 0;
      const gap = (to - from + count) % count;

      if (gap > 1) {
        PathNodeRemoval.bridge(contour, { nodes, position, from, gap });
      }
    }

    return { ...contour, nodes };
  }

  private static bridge(contour: PathContour, run: { readonly nodes: PathNode[]; readonly position: number; readonly from: number; readonly gap: number }): void
  {
    const count = contour.nodes.length;
    const points: Point[] = [];

    for (let step = 0; step < run.gap; step += 1) {
      const start = contour.nodes[(run.from + step) % count];
      const end = contour.nodes[(run.from + step + 1) % count];

      if (start === undefined || end === undefined) {
        return;
      }

      const samples = CubicBezier.flatten(start.point, start.out ?? start.point, end.in ?? end.point, end.point, PATH_SEGMENT_CONFIG.refitSamples);
      points.push(...(step === 0 ? samples : samples.slice(1)));
    }

    const first = points[0];
    const second = points[1];
    const last = points[points.length - 1];
    const beforeLast = points[points.length - 2];
    const startNode = run.nodes[run.position];
    const endIndex = (run.position + 1) % run.nodes.length;
    const endNode = run.nodes[endIndex];

    if (first === undefined || second === undefined || last === undefined || beforeLast === undefined || startNode === undefined || endNode === undefined) {
      return;
    }

    const left = PathNodeEditing.unit(PathNodeEditing.subtract(startNode.out ?? second, first)) ?? { x: 1, y: 0 };
    const right = PathNodeEditing.unit(PathNodeEditing.subtract(endNode.in ?? beforeLast, last)) ?? { x: -1, y: 0 };
    const [curve] = fitCubic<[number, number]>(points.map((point): [number, number] => [point.x, point.y]), [left.x, left.y], [right.x, right.y], Number.MAX_VALUE);

    if (curve === undefined) {
      return;
    }

    const [, [outX, outY], [inX, inY]] = curve;
    run.nodes[run.position] = { ...startNode, out: { x: outX, y: outY } };
    run.nodes[endIndex] = { ...endNode, in: { x: inX, y: inY } };
  }
}
