import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import { PathModel } from "@/Domain/Editing/Models/PathModel";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";

export class TraceFrameMapping
{
  readonly matrix: Matrix2D;

  constructor(matrix: Matrix2D)
  {
    this.matrix = matrix;
  }

  get identity(): boolean
  {
    const { a, b, c, d, e, f } = this.matrix;

    return a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0;
  }

  get axisAligned(): boolean
  {
    return Math.abs(this.matrix.b) < 1e-9 && Math.abs(this.matrix.c) < 1e-9;
  }

  get uniform(): boolean
  {
    return this.axisAligned && Math.abs(Math.abs(this.matrix.a) - Math.abs(this.matrix.d)) <= 1e-6 * Math.abs(this.matrix.a);
  }

  get scale(): number
  {
    return Math.sqrt(Math.abs(this.matrix.a * this.matrix.d - this.matrix.b * this.matrix.c));
  }

  contours(d: string): readonly PathContour[]
  {
    const parsed = PathModel.parse(d);

    return this.identity ? parsed : PathModel.transform(parsed, this.matrix);
  }

  path(d: string): string
  {
    return this.identity ? d : PathModel.serialize(this.contours(d));
  }

  point(point: Point): Point
  {
    return AffineMatrix.transformPoint(this.matrix, point);
  }

  box([x, y, width, height]: readonly [number, number, number, number]): Rect
  {
    const corners = [{ x, y }, { x: x + width, y }, { x, y: y + height }, { x: x + width, y: y + height }].map((corner) => this.point(corner));
    const xs = corners.map((corner) => corner.x);
    const ys = corners.map((corner) => corner.y);
    const left = Math.min(...xs);
    const top = Math.min(...ys);

    return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
  }

  serialize(): string
  {
    return AffineMatrix.serialize(this.matrix);
  }

  static number(value: number): string
  {
    return GeometryNumber.format(value, 2);
  }
}
