import { describe, expect, it } from "vitest";

import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { TransformMeasurement } from "@/Views/Models/Editor/Inspector/Models/TransformMeasurement";

function components(transform: string)
{
  const tree = SvgTreeParser.parse(`<svg xmlns="http://www.w3.org/2000/svg"><g transform="${transform}"/></svg>`);

  return TransformMeasurement.readComponents(tree, [0]);
}

describe("TransformMeasurement", () => {
  it("reads a turn past 90° as a rotation, not as a flip", () => {
    const result = components("rotate(170)");

    expect(result.rotation).toBeCloseTo(170);
    expect(result.scaleX).toBeCloseTo(1);
    expect(result.scaleY).toBeCloseTo(1);
  });

  it("still reads a mirrored layer as a negative X scale", () => {
    const result = components("scale(-1 1)");

    expect(result.scaleX).toBeCloseTo(-1);
    expect(result.scaleY).toBeCloseTo(1);
    expect(result.rotation).toBeCloseTo(0);
  });
});
