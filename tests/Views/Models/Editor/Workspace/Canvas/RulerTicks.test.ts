import { describe, expect, it } from "vitest";

import { RulerTicks } from "@/Views/Models/Editor/Workspace/Canvas/RulerTicks";

describe("RulerTicks", () => {
  it("picks the smallest 1/2/5 step that keeps labels apart", () => {
    expect(RulerTicks.majorStep(1)).toBe(100);
    expect(RulerTicks.majorStep(0.5)).toBe(200);
    expect(RulerTicks.majorStep(2)).toBe(50);
    expect(RulerTicks.majorStep(10)).toBe(10);
    expect(RulerTicks.majorStep(100)).toBe(1);
    expect(RulerTicks.majorStep(400)).toBeCloseTo(0.2);
  });

  it("maps frame units to screen px from the frame origin", () => {
    const ticks = RulerTicks.compute({ origin: 50, unitPx: 1, length: 300 });
    const majors = ticks.filter((tick) => tick.major);

    expect(majors.map((tick) => tick.value)).toEqual([0, 100, 200]);
    expect(majors.map((tick) => tick.px)).toEqual([50, 150, 250]);
    expect(ticks[0]).toEqual({ value: -40, px: 10, major: false });
    expect(ticks.length).toBe(15);
  });

  it("keeps fractional graduations free of float noise", () => {
    const values = RulerTicks.compute({ origin: 0, unitPx: 400, length: 400 }).map((tick) => tick.value);

    expect(values).toContain(0.12);
    expect(values).toContain(0.6);
  });

  it("returns nothing for an empty or degenerate axis", () => {
    expect(RulerTicks.compute({ origin: 0, unitPx: 0, length: 100 })).toEqual([]);
    expect(RulerTicks.compute({ origin: 0, unitPx: 1, length: 0 })).toEqual([]);
  });

  it("formats values with at most two decimals", () => {
    expect(RulerTicks.format(12.3456)).toBe("12.35");
    expect(RulerTicks.format(-0)).toBe("0");
    expect(RulerTicks.format(200)).toBe("200");
  });
});
