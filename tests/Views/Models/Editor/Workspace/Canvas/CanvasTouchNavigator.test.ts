import { describe, expect, it } from "vitest";

import { CanvasTouchNavigator } from "@/Views/Models/Editor/Workspace/Canvas/CanvasTouchNavigator";

describe("CanvasTouchNavigator", () => {
  it("pans with the fingers' midpoint and zooms with their spread", () => {
    const navigator = new CanvasTouchNavigator();

    expect(navigator.down(1, { x: 0, y: 0 }, 0)).toBe(false);
    expect(navigator.down(2, { x: 100, y: 0 }, 0)).toBe(true);

    const step = navigator.move(2, { x: 200, y: 0 });

    expect(step).toEqual({ pan: { x: 50, y: 0 }, zoom: 2, anchor: { x: 100, y: 0 } });
    expect(navigator.up(1, 1000)).toBe(0);
    expect(navigator.up(2, 1000)).toBe(0);
    expect(navigator.idle).toBe(true);
  });

  it("reports a quick still tap with the number of fingers", () => {
    const navigator = new CanvasTouchNavigator();

    navigator.down(1, { x: 0, y: 0 }, 0);
    navigator.down(2, { x: 50, y: 0 }, 10);
    navigator.down(3, { x: 100, y: 0 }, 20);

    expect(navigator.up(1, 100)).toBe(0);
    expect(navigator.up(2, 110)).toBe(0);
    expect(navigator.up(3, 120)).toBe(3);
  });
});
