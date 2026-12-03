import { describe, expect, it } from "vitest";

import { EditSnapping } from "@/Domain/Editing/Models/EditSnapping";

describe("EditSnapping", () => {
  it("snaps each axis to the closest line within the threshold and draws a guide across both boxes", () => {
    const moving = { x: 0, y: 0, width: 10, height: 10 };
    const target = { x: 50, y: 40, width: 20, height: 20 };

    const result = EditSnapping.snap(moving, { x: 38, y: 3 }, { targets: [target], threshold: 3 });

    expect(result.delta).toEqual({ x: 40, y: 3 });
    expect(result.guides).toEqual([{ from: { x: 50, y: 3 }, to: { x: 50, y: 60 } }]);
  });

  it("leaves the move alone when nothing is close", () => {
    const result = EditSnapping.snap({ x: 0, y: 0, width: 10, height: 10 }, { x: 5, y: 5 }, { targets: [{ x: 100, y: 100, width: 5, height: 5 }], threshold: 3 });

    expect(result).toEqual({ delta: { x: 5, y: 5 }, guides: [] });
  });
});
