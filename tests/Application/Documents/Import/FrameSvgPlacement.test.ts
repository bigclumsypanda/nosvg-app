import { describe, expect, it } from "vitest";

import { FrameSvgPlacement } from "@/Application/Documents/Import/FrameSvgPlacement";

const FRAME = { minX: 0, minY: 0, width: 800, height: 600 };

describe("FrameSvgPlacement", () => {
  it("keeps small artwork at natural size, centered in the frame", () => {
    expect(FrameSvgPlacement.transform({ source: { minX: 0, minY: 0, width: 100, height: 50 }, target: FRAME, anchor: null })).toBe("translate(350 275)");
  });

  it("scales oversized artwork down to fit and compensates the source origin", () => {
    const transform = FrameSvgPlacement.transform({ source: { minX: 10, minY: 20, width: 1600, height: 600 }, target: FRAME, anchor: null });

    expect(transform).toBe("translate(-5 140) scale(0.5)");
  });

  it("centers on the drop anchor", () => {
    expect(FrameSvgPlacement.transform({ source: { minX: 0, minY: 0, width: 20, height: 20 }, target: FRAME, anchor: { x: 10, y: 10 } })).toBe("");
  });
});
