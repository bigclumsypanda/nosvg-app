import { describe, expect, it } from "vitest";

import { PathComponents } from "@/Domain/Editing/Models/PathComponents";
import { PathModel } from "@/Domain/Editing/Models/PathModel";

describe("PathComponents", () => {
  it("keeps every hole with the shape around it and parts the separate shapes", () => {
    const d = "M0 0H100V100H0Z M20 20V80H80V20Z M200 0H250V50H200Z M45 45H55V55H45Z";
    const components = PathComponents.of(d);

    expect(components.map((contours) => contours.length)).toEqual([2, 1, 1]);
    expect(PathModel.bounds(components[0]!)).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    expect(PathModel.bounds(components[1]!)).toMatchObject({ x: 200, width: 50 });
    expect(PathModel.bounds(components[2]!)).toMatchObject({ x: 45, width: 10 });
  });
});
