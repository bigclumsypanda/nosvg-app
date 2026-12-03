import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { IDENTITY_MATRIX, TRANSFORM_ORIGIN_PATTERN } from "../Config/MatrixDefaults";
import type { Matrix2D } from "../Interfaces/Matrix2D";
import type { Point } from "../Interfaces/Point";
import { AffineMatrix } from "./AffineMatrix";

export class SvgTransformAttribute
{
  static parse(value?: string): Matrix2D
  {
    const input = (value ?? "").trim();

    if (input === "" || input === "none") {
      return IDENTITY_MATRIX;
    }

    const expression = /([a-zA-Z]+)\s*\(([^)]*)\)/g;
    let matrix = IDENTITY_MATRIX;
    let consumed = 0;
    let match: RegExpExecArray | null;

    while ((match = expression.exec(input)) !== null) {
      if (input.slice(consumed, match.index).trim() !== "") {
        throw new RangeError("transform contains unsupported syntax");
      }

      matrix = AffineMatrix.multiply(matrix, SvgTransformAttribute.functionMatrix(match[1]!, match[2]!));
      consumed = expression.lastIndex;
    }

    if (consumed === 0 || input.slice(consumed).trim() !== "") {
      throw new RangeError("transform contains unsupported syntax");
    }

    return matrix;
  }

  static elementTransform(node: SvgElement): Matrix2D
  {
    const local = SvgTransformAttribute.parse(SvgNavigation.getAttribute(node, "transform"));
    const origin = SvgTransformAttribute.origin(node);

    return origin === null ? local : SvgTransformAttribute.aroundPoint(local, origin);
  }

  static origin(node: SvgElement): Point | null
  {
    const value = SvgNavigation.getAttribute(node, "transform-origin");
    const match = value === undefined ? null : TRANSFORM_ORIGIN_PATTERN.exec(value.trim());

    if (match === null) {
      return null;
    }

    return { x: Number(match[1]), y: Number(match[2] ?? 0) };
  }

  static aroundPoint(matrix: Matrix2D, pivot: Point): Matrix2D
  {
    return AffineMatrix.multiply(AffineMatrix.translation(pivot), AffineMatrix.multiply(matrix, AffineMatrix.translation({ x: -pivot.x, y: -pivot.y })));
  }

  private static functionMatrix(name: string, rawArguments: string): Matrix2D
  {
    const values = SvgTransformAttribute.parseNumbers(rawArguments);

    switch (name) {
      case "matrix":
        SvgTransformAttribute.expectArgumentCount(name, values, 6);

        return {
          a: values[0]!,
          b: values[1]!,
          c: values[2]!,
          d: values[3]!,
          e: values[4]!,
          f: values[5]!,
        };

      case "translate":
        SvgTransformAttribute.expectArgumentCount(name, values, 1, 2);

        return AffineMatrix.translation({ x: values[0]!, y: values[1] ?? 0 });

      case "scale":
        SvgTransformAttribute.expectArgumentCount(name, values, 1, 2);

        return AffineMatrix.scale({ x: values[0]!, y: values[1] ?? values[0]! });

      case "rotate": {
        SvgTransformAttribute.expectArgumentCount(name, values, 1, 3);
        const rotation = AffineMatrix.rotation(values[0]!);

        if (values.length === 1) {
          return rotation;
        }

        return SvgTransformAttribute.aroundPoint(rotation, { x: values[1]!, y: values[2]! });
      }

      case "skewX":
        SvgTransformAttribute.expectArgumentCount(name, values, 1);

        return AffineMatrix.skewX(values[0]!);

      case "skewY":
        SvgTransformAttribute.expectArgumentCount(name, values, 1);

        return AffineMatrix.skewY(values[0]!);

      default:
        throw new RangeError(`unsupported transform function '${name}'`);
    }
  }

  private static parseNumbers(value: string): number[]
  {
    const tokens = value.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
    const compact = value.replace(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g, "");

    if (compact.replace(/[\s,]/g, "") !== "") {
      throw new RangeError("transform arguments must be finite numbers");
    }

    return tokens.map(Number);
  }

  private static expectArgumentCount(name: string, values: readonly number[], min: number, max = min): void
  {
    if (values.length < min || values.length > max) {
      throw new RangeError(`${name} expects ${min === max ? min : `${min} or ${max}`} arguments`);
    }
  }
}
