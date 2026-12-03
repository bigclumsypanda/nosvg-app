import { describe, expect, it } from "vitest";

import { PictureColorSummary } from "@/Application/Chat/Images/PictureColorSummary";

function pixels(...runs: readonly (readonly [number, number, number, number, number])[]): number[]
{
  return runs.flatMap(([count, red, green, blue, alpha]) => Array.from({ length: count }, () => [red, green, blue, alpha]).flat());
}

describe("PictureColorSummary", () => {
  it("names the main colors by share, folds edge blends into their color and leaves out stray pixels and transparency", () => {
    const summary = PictureColorSummary.of(pixels([600, 24, 46, 98, 255], [300, 212, 175, 55, 255], [80, 30, 50, 100, 255], [5, 128, 128, 128, 255], [15, 0, 0, 0, 0]));

    expect(summary.colors.map((color) => color.hex)).toEqual(["#192E62", "#D4AF37"]);
    expect(summary.colors[0]?.share).toBeCloseTo(0.69, 2);
    expect(summary.transparent).toBe(0.02);
  });
});
