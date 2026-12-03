import { describe, expect, it } from "vitest";

import type { FrameLayerBox } from "@/Views/Models/Editor/Workspace/Canvas/Interfaces/FrameLayerBox";
import { LayerHitTest } from "@/Views/Models/Editor/Workspace/Canvas/LayerHitTest";

function box(id: string, parentId: string | null, bounds: FrameLayerBox["bounds"], extra: Partial<FrameLayerBox> = {}): FrameLayerBox
{
  return { id, parentId, name: id, path: [], paintPaths: [[]], locked: false, visible: true, isGroup: false, bounds, ...extra };
}

const BOXES: readonly FrameLayerBox[] = [
  box("sky", null, { x: 0, y: 0, width: 100, height: 100 }),
  box("house", null, { x: 20, y: 20, width: 40, height: 40 }, { isGroup: true }),
  box("door", "house", { x: 30, y: 40, width: 10, height: 20 }),
  box("ghost", null, { x: 0, y: 0, width: 100, height: 100 }, { visible: false }),
];

describe("LayerHitTest", () => {
  it("picks the topmost visible top-level layer", () => {
    expect(LayerHitTest.layerAt(BOXES, { x: 35, y: 45 }, null)?.id).toBe("house");
    expect(LayerHitTest.layerAt(BOXES, { x: 90, y: 90 }, null)?.id).toBe("sky");
  });

  it("prefers the topmost layer whose silhouette covers the point over a bigger box painted above it", () => {
    const covered = new Set(["sky"]);

    expect(LayerHitTest.layerAt(BOXES, { x: 35, y: 45 }, null, (candidate) => covered.has(candidate.id))?.id).toBe("sky");
    expect(LayerHitTest.layerAt(BOXES, { x: 35, y: 45 }, null, () => false)?.id).toBe("house");
  });

  it("picks siblings inside the selection scope and falls back outside it", () => {
    expect(LayerHitTest.layerAt(BOXES, { x: 35, y: 45 }, "house")?.id).toBe("door");
    expect(LayerHitTest.layerAt(BOXES, { x: 90, y: 90 }, "house")?.id).toBe("sky");
  });

  it("derives the scope and union bounds from a selection", () => {
    expect(LayerHitTest.scopeOf(BOXES, ["door"])).toBe("house");
    expect(LayerHitTest.scopeOf(BOXES, ["door", "sky"])).toBeNull();
    expect(LayerHitTest.unionBounds(BOXES, ["door", "house"])).toEqual({ x: 20, y: 20, width: 40, height: 40 });
  });
});
