import { DEFAULT_MATRIX_PRECISION, IDENTITY_MATRIX, MATRIX_EPSILON } from "../Config/MatrixDefaults";
import type { Matrix2D } from "../Interfaces/Matrix2D";
import type { Point } from "../Interfaces/Point";
import { GeometryNumber } from "./GeometryNumber";

export class AffineMatrix
{
  static readonly IDENTITY: Matrix2D = IDENTITY_MATRIX;

  static multiply(left: Matrix2D, right: Matrix2D): Matrix2D
  {
    return {
      a: left.a * right.a + left.c * right.b,
      b: left.b * right.a + left.d * right.b,
      c: left.a * right.c + left.c * right.d,
      d: left.b * right.c + left.d * right.d,
      e: left.a * right.e + left.c * right.f + left.e,
      f: left.b * right.e + left.d * right.f + left.f,
    };
  }

  static invert(matrix: Matrix2D): Matrix2D
  {
    const determinant = matrix.a * matrix.d - matrix.b * matrix.c;

    if (!Number.isFinite(determinant) || Math.abs(determinant) <= MATRIX_EPSILON) {
      throw new RangeError("matrix is not invertible");
    }

    return {
      a: matrix.d / determinant,
      b: -matrix.b / determinant,
      c: -matrix.c / determinant,
      d: matrix.a / determinant,
      e: (matrix.c * matrix.f - matrix.d * matrix.e) / determinant,
      f: (matrix.b * matrix.e - matrix.a * matrix.f) / determinant,
    };
  }

  static transformPoint(matrix: Matrix2D, point: Point): Point
  {
    return {
      x: matrix.a * point.x + matrix.c * point.y + matrix.e,
      y: matrix.b * point.x + matrix.d * point.y + matrix.f,
    };
  }

  static translation(offset: Point): Matrix2D
  {
    return { a: 1, b: 0, c: 0, d: 1, e: offset.x, f: offset.y };
  }

  static scale(scale: Point): Matrix2D
  {
    return { a: scale.x, b: 0, c: 0, d: scale.y, e: 0, f: 0 };
  }

  static rotation(degrees: number): Matrix2D
  {
    const radians = (degrees * Math.PI) / 180;
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);

    return { a: cosine, b: sine, c: -sine, d: cosine, e: 0, f: 0 };
  }

  static skewX(degrees: number): Matrix2D
  {
    return { a: 1, b: 0, c: Math.tan((degrees * Math.PI) / 180), d: 1, e: 0, f: 0 };
  }

  static skewY(degrees: number): Matrix2D
  {
    return { a: 1, b: Math.tan((degrees * Math.PI) / 180), c: 0, d: 1, e: 0, f: 0 };
  }

  static serialize(matrix: Matrix2D, precision = DEFAULT_MATRIX_PRECISION): string
  {
    return `matrix(${
      [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f]
        .map((value) => GeometryNumber.format(value, precision))
        .join(" ")
    })`;
  }
}
