import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import type { PathContour } from "../Interfaces/PathContour";
import type { PathNode } from "../Interfaces/PathNode";
import type { PathNodeRef } from "../Interfaces/PathNodeRef";
import type { PathNodeType } from "../Types/PathNodeType";
import { CubicBezier } from "./CubicBezier";

export class PathNodeEditing
{
  static moveNodes(contours: readonly PathContour[], refs: readonly PathNodeRef[], delta: Point): readonly PathContour[]
  {
    return PathNodeEditing.mapNodes(contours, refs, (node) => ({
      ...node,
      point: PathNodeEditing.add(node.point, delta),
      in: node.in === null ? null : PathNodeEditing.add(node.in, delta),
      out: node.out === null ? null : PathNodeEditing.add(node.out, delta),
    }));
  }

  static moveHandle(contours: readonly PathContour[], ref: PathNodeRef, input: { readonly side: "in" | "out"; readonly point: Point }): readonly PathContour[]
  {
    return PathNodeEditing.mapNodes(contours, [ref], (node) => {
      const moved = input.side === "in" ? { ...node, in: input.point } : { ...node, out: input.point };
      const opposite = input.side === "in" ? node.out : node.in;

      if (node.type === "cusp" || opposite === null) {
        return moved;
      }

      const direction = PathNodeEditing.unit(PathNodeEditing.subtract(node.point, input.point));
      const length = node.type === "symmetric" ? CubicBezier.distance(node.point, input.point) : CubicBezier.distance(node.point, opposite);
      const mirrored = direction === null ? opposite : PathNodeEditing.add(node.point, PathNodeEditing.scale(direction, length));

      return input.side === "in" ? { ...moved, out: mirrored } : { ...moved, in: mirrored };
    });
  }

  static setType(contours: readonly PathContour[], refs: readonly PathNodeRef[], type: PathNodeType): readonly PathContour[]
  {
    return contours.map((contour, contourIndex) => ({
      ...contour,
      nodes: contour.nodes.map((node, nodeIndex) => {
        const selected = refs.some((ref) => ref.contour === contourIndex && ref.node === nodeIndex);

        return selected ? PathNodeEditing.retype(contour, nodeIndex, type) : node;
      }),
    }));
  }

  static nodeAt(contours: readonly PathContour[], ref: PathNodeRef): PathNode | undefined
  {
    return contours[ref.contour]?.nodes[ref.node];
  }

  static add(left: Point, right: Point): Point
  {
    return { x: left.x + right.x, y: left.y + right.y };
  }

  static subtract(left: Point, right: Point): Point
  {
    return { x: left.x - right.x, y: left.y - right.y };
  }

  static scale(point: Point, factor: number): Point
  {
    return { x: point.x * factor, y: point.y * factor };
  }

  static unit(point: Point): Point | null
  {
    const length = Math.hypot(point.x, point.y);

    return length < 1e-9 ? null : { x: point.x / length, y: point.y / length };
  }

  private static retype(contour: PathContour, index: number, type: PathNodeType): PathNode
  {
    const node = contour.nodes[index];

    if (node === undefined || type === "cusp") {
      return node === undefined ? { point: { x: 0, y: 0 }, in: null, out: null, type } : { ...node, type };
    }

    const previous = PathNodeEditing.neighbor(contour, index, -1);
    const next = PathNodeEditing.neighbor(contour, index, 1);
    const tangent = PathNodeEditing.tangent(node, previous, next);

    if (tangent === null) {
      return { ...node, type };
    }

    let inLength = PathNodeEditing.handleLength(node.point, node.in, previous);
    let outLength = PathNodeEditing.handleLength(node.point, node.out, next);

    if (type === "symmetric") {
      const average = (inLength + outLength) / 2;
      inLength = previous === undefined ? 0 : average;
      outLength = next === undefined ? 0 : average;
    }

    return {
      point: node.point,
      in: inLength === 0 ? null : PathNodeEditing.add(node.point, PathNodeEditing.scale(tangent, -inLength)),
      out: outLength === 0 ? null : PathNodeEditing.add(node.point, PathNodeEditing.scale(tangent, outLength)),
      type,
    };
  }

  private static handleLength(anchor: Point, handle: Point | null, neighbor: PathNode | undefined): number
  {
    if (handle !== null) {
      return CubicBezier.distance(anchor, handle);
    }

    return neighbor === undefined ? 0 : CubicBezier.distance(neighbor.point, anchor) / 3;
  }

  private static tangent(node: PathNode, previous: PathNode | undefined, next: PathNode | undefined): Point | null
  {
    if (node.in !== null && node.out !== null) {
      return PathNodeEditing.unit(PathNodeEditing.subtract(node.out, node.in));
    }

    const from = node.in ?? previous?.point ?? node.point;
    const to = node.out ?? next?.point ?? node.point;

    return PathNodeEditing.unit(PathNodeEditing.subtract(to, from));
  }

  private static neighbor(contour: PathContour, index: number, step: number): PathNode | undefined
  {
    const count = contour.nodes.length;
    const target = index + step;

    if (contour.closed) {
      return contour.nodes[(target + count) % count];
    }

    return contour.nodes[target];
  }

  private static mapNodes(contours: readonly PathContour[], refs: readonly PathNodeRef[], map: (node: PathNode) => PathNode): readonly PathContour[]
  {
    return contours.map((contour, contourIndex) => {
      const touched = refs.some((ref) => ref.contour === contourIndex);

      if (!touched) {
        return contour;
      }

      return {
        ...contour,
        nodes: contour.nodes.map((node, nodeIndex) => (refs.some((ref) => ref.contour === contourIndex && ref.node === nodeIndex) ? map(node) : node)),
      };
    });
  }
}
