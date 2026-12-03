import { describe, expect, it } from "vitest";

import { MagnifierArguments } from "@/Application/Agents/Models/MagnifierArguments";

describe("MagnifierArguments", () => {
  it("asks the magnifier only when region, grid or pick is given, and refuses malformed ones", () => {
    expect(MagnifierArguments.request({ file: "f1" })).toBeNull();
    expect(MagnifierArguments.request({ pick: [{ x: 3, y: 4 }] })).toEqual({ region: null, grid: false, pick: [{ x: 3, y: 4 }] });
    expect(MagnifierArguments.validate({ region: { x: 0, y: 0, width: 10, height: 10 }, grid: true, pick: [{ x: 1, y: 2 }] })).toBeNull();
    expect(MagnifierArguments.validate({ region: { x: 0, y: 0, width: 0, height: 10 } })).toMatch(/region/);
    expect(MagnifierArguments.validate({ grid: "yes" })).toMatch(/grid/);
    expect(MagnifierArguments.validate({ pick: [{ x: 1 }] })).toMatch(/pick/);
  });
});
