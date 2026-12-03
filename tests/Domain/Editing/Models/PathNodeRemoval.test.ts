import { describe, expect, it } from "vitest";

import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import { PathNodeRemoval } from "@/Domain/Editing/Models/PathNodeRemoval";
import { PathSegmentLocator } from "@/Domain/Editing/Models/PathSegmentLocator";

const ARC: readonly PathContour[] = [{
  closed: false,
  nodes: [
    { point: { x: 0, y: 0 }, in: null, out: { x: 0, y: 27.6 }, type: "smooth" },
    { point: { x: 50, y: 50 }, in: { x: 22.4, y: 50 }, out: { x: 77.6, y: 50 }, type: "smooth" },
    { point: { x: 100, y: 0 }, in: { x: 100, y: 27.6 }, out: null, type: "smooth" },
  ],
}];

describe("PathNodeRemoval", () => {
  it("keeps the shape when a node in the middle of a curve is deleted", () => {
    const removed = PathNodeRemoval.removePreservingShape(ARC, [{ contour: 0, node: 1 }]);
    const middle = PathSegmentLocator.pointAt(removed, { contour: 0, from: 0, to: 1 }, 0.5);

    expect(removed[0]?.nodes).toHaveLength(2);
    expect(middle?.x).toBeCloseTo(50, 0);
    expect(middle?.y).toBeGreaterThan(45);
  });

  it("shortens an open path when an end node is deleted", () => {
    const removed = PathNodeRemoval.removePreservingShape(ARC, [{ contour: 0, node: 2 }]);

    expect(removed[0]?.nodes.map((node) => node.point)).toEqual([{ x: 0, y: 0 }, { x: 50, y: 50 }]);
  });
});
