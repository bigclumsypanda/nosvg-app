import { describe, expect, it } from "vitest";

import { LayerGestureRotation } from "@/Views/Models/Editor/Workspace/Canvas/LayerGestureRotation";
import { LayerRotationMath } from "@/Views/Models/Editor/Workspace/Canvas/LayerRotationMath";

describe("LayerRotationMath", () => {
  it("measures the turn between two pointer bearings, the short way round", () => {
    expect(LayerRotationMath.turn(0, 90, false)).toBe(90);
    expect(LayerRotationMath.turn(170, -170, false)).toBe(20);
    expect(LayerRotationMath.turn(-170, 170, false)).toBe(-20);
  });

  it("snaps to 15° steps with Shift", () => {
    expect(LayerRotationMath.turn(0, 37, true)).toBe(30);
    expect(LayerRotationMath.turn(0, 38, true)).toBe(45);
  });

  it("builds a preview matrix that keeps the pivot in place", () => {
    const pivot = { x: 50, y: 20 };
    const m = LayerRotationMath.matrixAround(pivot, 90);

    expect(m.a * pivot.x + m.c * pivot.y + m.e).toBeCloseTo(pivot.x);
    expect(m.b * pivot.x + m.d * pivot.y + m.f).toBeCloseTo(pivot.y);
    expect(m.b * 60 + m.d * 20 + m.f).toBeCloseTo(30);
  });

  it("turns around the center of the selection box and follows the pointer", () => {
    const state = LayerGestureRotation.start({ x: 0, y: 0, width: 100, height: 100 }, { x: 100, y: 50 });

    LayerGestureRotation.turnTo(state, { x: 50, y: 100 }, false);

    expect(state.pivot).toEqual({ x: 50, y: 50 });
    expect(state.degrees).toBeCloseTo(90);
  });
});
