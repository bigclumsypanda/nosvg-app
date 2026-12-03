import { describe, expect, it } from "vitest";

import { StrokeSimplifier } from "@/Domain/Drawing/Models/StrokeSimplifier";

describe("StrokeSimplifier", () => {
  it("drops points that sit on the line their neighbors describe", () => {
    const points = Array.from({ length: 50 }, (_, index) => ({ x: index, y: 0 }));

    expect(StrokeSimplifier.simplify(points, 0.5)).toEqual([{ x: 0, y: 0 }, { x: 49, y: 0 }]);
  });

  it("keeps a corner the tolerance cannot absorb", () => {
    const points = [{ x: 0, y: 0 }, { x: 5, y: 10 }, { x: 10, y: 0 }];

    expect(StrokeSimplifier.simplify(points, 0.5)).toEqual(points);
  });

  it("keeps both ends of a stroke", () => {
    const points = [{ x: 0, y: 0 }, { x: 1, y: 0.1 }, { x: 2, y: 0 }, { x: 3, y: 0.1 }, { x: 4, y: 0 }];
    const simplified = StrokeSimplifier.simplify(points, 1);

    expect(simplified[0]).toEqual({ x: 0, y: 0 });
    expect(simplified[simplified.length - 1]).toEqual({ x: 4, y: 0 });
  });

  it("survives a stroke deep enough to overflow a recursive walk", () => {
    const points = Array.from({ length: 12_000 }, (_, index) => ({ x: index, y: index % 2 }));

    expect(() => StrokeSimplifier.simplify(points, 0.1)).not.toThrow();
  });

  it("measures distance to a degenerate segment as distance to its point", () => {
    expect(StrokeSimplifier.distanceToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(5);
  });
});
