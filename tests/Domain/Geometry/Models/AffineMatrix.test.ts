import { describe, expect, it } from "vitest";

import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { SvgTransformAttribute } from "@/Domain/Geometry/Models/SvgTransformAttribute";

describe("AffineMatrix", () => {
  it("inverts a composed transform back to the identity", () => {
    const matrix = AffineMatrix.multiply(AffineMatrix.translation({ x: 12, y: -8 }), AffineMatrix.multiply(AffineMatrix.rotation(37), AffineMatrix.scale({ x: -2, y: 3 })));
    const point = { x: 4.5, y: -7.25 };
    const roundTrip = AffineMatrix.transformPoint(AffineMatrix.invert(matrix), AffineMatrix.transformPoint(matrix, point));

    expect(roundTrip.x).toBeCloseTo(point.x, 8);
    expect(roundTrip.y).toBeCloseTo(point.y, 8);
  });

  it("serializes a matrix that parses back to the same transform", () => {
    const parsed = SvgTransformAttribute.parse("translate(10 20) rotate(90) scale(2)");
    const reparsed = SvgTransformAttribute.parse(AffineMatrix.serialize(parsed));

    for (const [actual, expected] of [[parsed.a, 0], [parsed.b, 2], [parsed.c, -2], [parsed.d, 0], [parsed.e, 10], [parsed.f, 20]] as const) {
      expect(actual).toBeCloseTo(expected, 8);
    }

    for (const key of ["a", "b", "c", "d", "e", "f"] as const) {
      expect(reparsed[key]).toBeCloseTo(parsed[key], 6);
    }
  });
});
