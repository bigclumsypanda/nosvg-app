import { describe, expect, it } from "vitest";

import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import { PathModel } from "@/Domain/Editing/Models/PathModel";
import { PathOffset } from "@/Domain/Editing/Models/PathOffset";

function span(contours: readonly PathContour[]): readonly [number, number]
{
  const xs = contours.flatMap((contour) => contour.nodes.map((node) => node.point.x));

  return [Math.round(Math.min(...xs)), Math.round(Math.max(...xs) - Math.min(...xs))];
}

describe("PathOffset", () => {
  const ring = "M0 0H100V100H0Z M10 10V90H90V10Z";

  it("makes a filled line thinner and thicker on both of its edges", () => {
    const thinner = PathModel.parse(PathOffset.offset(ring, -2, false));
    const thicker = PathModel.parse(PathOffset.offset(ring, 2, false));

    expect(thinner).toHaveLength(2);
    expect(span(thinner)).toEqual([2, 96]);
    expect(span(thicker)).toEqual([-2, 104]);
    expect(span([thinner[1]!])).toEqual([8, 84]);
  });

  it("measures a filled line's average width", () => {
    expect(PathOffset.width(ring, false)).toBeCloseTo(10);
  });

  it("leaves nothing when the line is thinner than what it loses", () => {
    expect(PathOffset.offset(ring, -6, true)).toBe("");
  });
});
