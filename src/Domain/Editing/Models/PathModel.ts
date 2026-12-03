import { arcToCubic, pathToAbsolute, quadToCubic } from "svg-path-commander/util";

import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";

import { EDIT_COORDINATE_PRECISION } from "../Config/EditingConfig";
import type { PathContour } from "../Interfaces/PathContour";
import type { PathNode } from "../Interfaces/PathNode";
import { PathContourBuilder } from "./PathContourBuilder";

export class PathModel
{
  static parse(d: string): readonly PathContour[]
  {
    let segments: readonly (readonly (string | number)[])[];

    try {
      segments = pathToAbsolute(d);
    } catch {
      return [];
    }

    const builder = new PathContourBuilder();

    for (const segment of segments) {
      PathModel.feed(builder, segment);
    }

    return builder.finish();
  }

  static serialize(contours: readonly PathContour[]): string
  {
    return contours
      .filter((contour) => contour.nodes.length > 0)
      .map((contour) => PathModel.serializeContour(contour))
      .join(" ");
  }

  static transform(contours: readonly PathContour[], matrix: Matrix2D): readonly PathContour[]
  {
    const map = (point: Point): Point => AffineMatrix.transformPoint(matrix, point);
    const mapHandle = (point: Point | null): Point | null => (point === null ? null : map(point));

    return contours.map((contour) => ({
      closed: contour.closed,
      nodes: contour.nodes.map((node) => ({ ...node, point: map(node.point), in: mapHandle(node.in), out: mapHandle(node.out) })),
    }));
  }

  static bounds(contours: readonly PathContour[]): Rect | null
  {
    const points = contours.flatMap((contour) => contour.nodes.flatMap((node) => [node.point, node.in, node.out].filter((point): point is Point => point !== null)));

    if (points.length === 0) {
      return null;
    }

    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);

    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  }

  static closeLoops(contours: readonly PathContour[]): readonly PathContour[]
  {
    return contours.map((contour) => {
      const first = contour.nodes[0];
      const last = contour.nodes[contour.nodes.length - 1];

      if (contour.closed || first === undefined || last === undefined || contour.nodes.length < 3) {
        return contour;
      }

      const same = Math.abs(first.point.x - last.point.x) < 1e-6 && Math.abs(first.point.y - last.point.y) < 1e-6;

      return same ? { closed: true, nodes: [{ ...first, in: last.in }, ...contour.nodes.slice(1, -1)] } : contour;
    });
  }

  static reverse(contour: PathContour): PathContour
  {
    return { closed: contour.closed, nodes: [...contour.nodes].reverse().map((node) => ({ ...node, in: node.out, out: node.in })) };
  }

  static number(value: number): string
  {
    return GeometryNumber.format(value, EDIT_COORDINATE_PRECISION);
  }

  private static feed(builder: PathContourBuilder, segment: readonly (string | number)[]): void
  {
    const [command, ...rest] = segment;
    const values = rest.map((value) => Number(value));
    const at = (index: number): number => values[index] ?? 0;

    switch (command) {
      case "M":
        builder.moveTo({ x: at(0), y: at(1) });

        return;

      case "L":
        builder.lineTo({ x: at(0), y: at(1) });

        return;

      case "H":
        builder.lineTo({ x: at(0), y: builder.current.y });

        return;

      case "V":
        builder.lineTo({ x: builder.current.x, y: at(0) });

        return;

      case "C":
        builder.curveTo({ x: at(0), y: at(1) }, { x: at(2), y: at(3) }, { x: at(4), y: at(5) });

        return;

      case "S":
        builder.curveTo(builder.reflectedCubicControl(), { x: at(0), y: at(1) }, { x: at(2), y: at(3) });

        return;

      case "Q":
        PathModel.quadratic(builder, { x: at(0), y: at(1) }, { x: at(2), y: at(3) });

        return;

      case "T":
        PathModel.quadratic(builder, builder.reflectedQuadraticControl(), { x: at(0), y: at(1) });

        return;

      case "A":
        PathModel.arc(builder, values);

        return;

      case "Z":
        builder.close();

        return;

      default:
        return;
    }
  }

  private static quadratic(builder: PathContourBuilder, control: Point, end: Point): void
  {
    const start = builder.current;
    const [c1x, c1y, c2x, c2y, x, y] = quadToCubic(start.x, start.y, control.x, control.y, end.x, end.y);
    builder.curveTo({ x: c1x, y: c1y }, { x: c2x, y: c2y }, { x, y });
    builder.rememberQuadraticControl(control);
  }

  private static arc(builder: PathContourBuilder, values: readonly number[]): void
  {
    const start = builder.current;
    const [rx = 0, ry = 0, angle = 0, largeArc = 0, sweep = 0, x = 0, y = 0] = values;

    if (rx === 0 || ry === 0) {
      builder.lineTo({ x, y });

      return;
    }

    const flat = arcToCubic(start.x, start.y, rx, ry, angle, largeArc, sweep, x, y);

    for (let index = 0; index + 5 < flat.length; index += 6) {
      builder.curveTo({ x: flat[index] ?? 0, y: flat[index + 1] ?? 0 }, { x: flat[index + 2] ?? 0, y: flat[index + 3] ?? 0 }, { x: flat[index + 4] ?? 0, y: flat[index + 5] ?? 0 });
    }
  }

  private static serializeContour(contour: PathContour): string
  {
    const [first, ...rest] = contour.nodes;

    if (first === undefined) {
      return "";
    }

    const parts = [`M${PathModel.point(first.point)}`];
    let previous = first;

    for (const node of rest) {
      parts.push(PathModel.segment(previous, node));
      previous = node;
    }

    if (contour.closed) {
      const closingCurve = previous.out !== null || first.in !== null;

      if (closingCurve && contour.nodes.length > 1) {
        parts.push(PathModel.segment(previous, first));
      }

      parts.push("Z");
    }

    return parts.join(" ");
  }

  private static segment(from: PathNode, to: PathNode): string
  {
    if (from.out === null && to.in === null) {
      return `L${PathModel.point(to.point)}`;
    }

    return `C${PathModel.point(from.out ?? from.point)} ${PathModel.point(to.in ?? to.point)} ${PathModel.point(to.point)}`;
  }

  private static point(point: Point): string
  {
    return `${PathModel.number(point.x)} ${PathModel.number(point.y)}`;
  }
}
