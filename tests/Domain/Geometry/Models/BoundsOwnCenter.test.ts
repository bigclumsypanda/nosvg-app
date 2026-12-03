import { describe, expect, it } from "vitest";

import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

function center(transform: string)
{
  const tree = SvgTreeParser.parse(`<svg xmlns="http://www.w3.org/2000/svg"><g transform="${transform}"><path d="M0 0 L40 0 L0 10 Z"/></g></svg>`);

  return BoundsMeasure.ownCenter(tree, [0]);
}

describe("BoundsMeasure.ownCenter", () => {
  it("is the center of the content before the element's own transform", () => {
    expect(center("translate(100 50)")).toEqual({ x: 120, y: 55 });
  });

  it("does not move when the element turns around it", () => {
    const turned = center("rotate(37 20 5)");

    expect(turned?.x).toBeCloseTo(20);
    expect(turned?.y).toBeCloseTo(5);
  });
});
