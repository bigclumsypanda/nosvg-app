import { describe, expect, it } from "vitest";

import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import type { PathNode } from "@/Domain/Editing/Interfaces/PathNode";
import { PathContinuation } from "@/Domain/Editing/Models/PathContinuation";

function corner(x: number, y: number): PathNode
{
  return { point: { x, y }, in: null, out: null, type: "cusp" };
}

const OPEN: readonly PathContour[] = [{ closed: false, nodes: [corner(0, 0), corner(10, 0)] }];

describe("PathContinuation", () => {
  it("continues a path from its start end and closes it on the other end", () => {
    const continued = PathContinuation.append(OPEN, { contour: 0, atStart: true }, { addition: { closed: false, nodes: [corner(0, 0), corner(0, 10)] }, closes: false });
    const closed = PathContinuation.append(OPEN, { contour: 0, atStart: false }, { addition: { closed: false, nodes: [corner(10, 0), corner(10, 10), corner(0, 0)] }, closes: true });

    expect(continued[0]?.nodes.map((node) => node.point)).toEqual([{ x: 10, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 10 }]);
    expect(closed[0]?.closed).toBe(true);
    expect(closed[0]?.nodes.map((node) => node.point)).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
  });
});
