import { describe, expect, it } from "vitest";

import { PackCanvasHitTest } from "@/Views/Models/Editor/Workspace/Canvas/PackCanvasHitTest";

const FRAMES = [
  { id: "a", rect: { x: 0, y: 0, width: 100, height: 100 } },
  { id: "b", rect: { x: 50, y: 50, width: 100, height: 100 } },
];

describe("PackCanvasHitTest", () => {
  it("hits the topmost frame with the active one first", () => {
    expect(PackCanvasHitTest.frameAt(FRAMES, null, { x: 75, y: 75 })).toBe("b");
    expect(PackCanvasHitTest.frameAt(FRAMES, "a", { x: 75, y: 75 })).toBe("a");
    expect(PackCanvasHitTest.frameAt(FRAMES, null, { x: 10, y: 10 })).toBe("a");
    expect(PackCanvasHitTest.frameAt(FRAMES, null, { x: 500, y: 500 })).toBeNull();
  });

  it("hits resize handles within the world radius", () => {
    const rect = { x: 0, y: 0, width: 100, height: 100 };

    expect(PackCanvasHitTest.handleAt(rect, { x: 0, y: 0 }, 8)).toBe("top-left");
    expect(PackCanvasHitTest.handleAt(rect, { x: 50, y: 100 }, 8)).toBe("bottom");
    expect(PackCanvasHitTest.handleAt(rect, { x: 50, y: 50 }, 8)).toBeNull();
  });

  it("maps edges to anchors and cursors", () => {
    const rect = { x: 10, y: 20, width: 100, height: 60 };

    expect(PackCanvasHitTest.edgeAnchor("top-left", rect)).toEqual({ x: 10, y: 20 });
    expect(PackCanvasHitTest.edgeAnchor("bottom-right", rect)).toEqual({ x: 110, y: 80 });
    expect(PackCanvasHitTest.edgeCursor("top-left")).toBe("nwse-resize");
    expect(PackCanvasHitTest.edgeCursor("left")).toBe("ew-resize");
    expect(PackCanvasHitTest.edgeCursor("top")).toBe("ns-resize");
  });
});
