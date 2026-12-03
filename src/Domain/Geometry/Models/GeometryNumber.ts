import type { Point } from "../Interfaces/Point";

export class GeometryNumber
{
  static assertFinite(value: number, label: string): void
  {
    if (!Number.isFinite(value)) {
      throw new RangeError(`${label} must be finite`);
    }
  }

  static assertFinitePoint(point: Point, label: string): void
  {
    GeometryNumber.assertFinite(point.x, `${label}.x`);
    GeometryNumber.assertFinite(point.y, `${label}.y`);
  }

  static read(value: string | undefined, fallback: number): number
  {
    if (value === undefined || value.trim() === "") {
      return fallback;
    }

    const parsed = Number(value.trim());

    return Number.isFinite(parsed) ? parsed : fallback;
  }

  static round(value: number, precision: number): number
  {
    const factor = 10 ** precision;
    const rounded = Math.round((value + Math.sign(value) * Number.EPSILON) * factor) / factor;

    return Object.is(rounded, -0) ? 0 : rounded;
  }

  static format(value: number, precision: number): string
  {
    return String(GeometryNumber.round(value, precision));
  }
}
