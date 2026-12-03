import { describe, expect, it } from "vitest";

import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import { PathSegmentEditing } from "@/Domain/Editing/Models/PathSegmentEditing";
import { PathSegmentLocator } from "@/Domain/Editing/Models/PathSegmentLocator";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";

const LINE: readonly PathContour[] = [{
  closed: false,
  nodes: [
    { point: { x: 0, y: 0 }, in: null, out: null, type: "cusp" },
    { point: { x: 90, y: 0 }, in: null, out: null, type: "cusp" },
  ],
}];

const SEGMENT = { contour: 0, from: 0, to: 1 };

describe("PathSegmentEditing", () => {
  it("finds the grabbed spot of a segment in frame space", () => {
    const hit = PathSegmentLocator.nearest(LINE, { x: 60, y: 3 }, AffineMatrix.IDENTITY);

    expect(hit?.segment).toEqual(SEGMENT);
    expect(PathSegmentLocator.pointAt(LINE, SEGMENT, hit?.t ?? 0)?.x).toBeCloseTo(60, 1);
    expect(hit?.distance).toBeCloseTo(3, 3);
  });

  it("bends a straight segment so the grabbed point follows the pointer", () => {
    const bent = PathSegmentEditing.drag(LINE, SEGMENT, { t: 0.5, delta: { x: 0, y: 30 } });
    const moved = PathSegmentLocator.pointAt(bent, SEGMENT, 0.5);

    expect(moved?.x).toBeCloseTo(45, 5);
    expect(moved?.y).toBeCloseTo(30, 5);
    expect(bent[0]?.nodes[0]?.point).toEqual({ x: 0, y: 0 });
  });

  it("drops a node exactly on the curve without changing its shape", () => {
    const curve = PathSegmentEditing.drag(LINE, SEGMENT, { t: 0.5, delta: { x: 0, y: 30 } });
    const before = PathSegmentLocator.pointAt(curve, SEGMENT, 0.3);
    const inserted = PathSegmentEditing.insertAt(curve, SEGMENT, 0.3);

    expect(inserted.node).toEqual({ contour: 0, node: 1 });
    expect(inserted.contours[0]?.nodes).toHaveLength(3);
    expect(inserted.contours[0]?.nodes[1]?.point.x).toBeCloseTo(before?.x ?? NaN, 6);
    expect(inserted.contours[0]?.nodes[1]?.point.y).toBeCloseTo(before?.y ?? NaN, 6);
  });
});
