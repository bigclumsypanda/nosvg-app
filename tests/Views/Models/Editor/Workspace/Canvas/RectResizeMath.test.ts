import { describe, expect, it } from "vitest";

import { RectResizeMath } from "@/Views/Models/Editor/Workspace/Canvas/RectResizeMath";

const START = { x: 10, y: 10, width: 100, height: 50 };

describe("RectResizeMath", () => {
  it("keeps the opposite edge fixed when dragging the left handle", () => {
    expect(RectResizeMath.resize(START, { edge: "left", dx: -20, dy: 99, minSize: 1, keepAspect: false })).toEqual({ x: -10, y: 10, width: 120, height: 50 });
  });

  it("clamps to the minimum size without moving the anchored edge", () => {
    expect(RectResizeMath.resize(START, { edge: "top-left", dx: 500, dy: 500, minSize: 8, keepAspect: false })).toEqual({ x: 102, y: 52, width: 8, height: 8 });
  });

  it("keeps the aspect ratio on Shift-dragged corners", () => {
    expect(RectResizeMath.resize(START, { edge: "bottom-right", dx: 100, dy: 0, minSize: 1, keepAspect: true })).toEqual({ x: 10, y: 10, width: 200, height: 100 });
  });
});
