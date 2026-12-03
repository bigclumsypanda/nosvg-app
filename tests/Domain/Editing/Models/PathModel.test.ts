import { describe, expect, it } from "vitest";

import type { PathNodeRef } from "@/Domain/Editing/Interfaces/PathNodeRef";
import { PathModel } from "@/Domain/Editing/Models/PathModel";
import { PathNodeEditing } from "@/Domain/Editing/Models/PathNodeEditing";
import { PathNodeTopology } from "@/Domain/Editing/Models/PathNodeTopology";
import { ShapePathConverter } from "@/Domain/Editing/Models/ShapePathConverter";
import { layerElement } from "@test/EditingFixtures";

const refs = (...nodes: readonly (readonly [number, number])[]): readonly PathNodeRef[] => nodes.map(([contour, node]) => ({ contour, node }));

describe("PathModel", () => {
  it("normalizes relative, shorthand and quadratic commands into M/L/C/Z", () => {
    expect(PathModel.serialize(PathModel.parse("m10 10 h10 v10 l-10 0 z"))).toBe("M10 10 L20 10 L20 20 L10 20 Z");
    expect(PathModel.serialize(PathModel.parse("M0 0 C0 10 10 10 10 0 S20 -10 20 0"))).toBe("M0 0 C0 10 10 10 10 0 C10 -10 20 -10 20 0");
    expect(PathModel.serialize(PathModel.parse("M0 0 Q6 6 12 0"))).toBe("M0 0 C4 4 8 4 12 0");
  });

  it("keeps a closed curve closed and reads smooth nodes as smooth", () => {
    const contours = PathModel.parse(ShapePathConverter.pathData(layerElement(`<circle cx="0" cy="0" r="10"/>`)) ?? "");

    expect(contours).toHaveLength(1);
    expect(contours[0]?.closed).toBe(true);
    expect(contours[0]?.nodes.every((node) => node.type !== "cusp")).toBe(true);
  });
});

describe("PathNodeTopology", () => {
  const square = () => PathModel.parse("M0 0 L10 0 L10 10 L0 10 Z");

  it("inserts a node halfway along the selected segment", () => {
    expect(PathModel.serialize(PathNodeTopology.insertNodes(square(), refs([0, 0], [0, 1])))).toBe("M0 0 L5 0 L10 0 L10 10 L0 10 Z");
  });

  it("opens a closed contour at a node and joins its ends back", () => {
    const opened = PathNodeTopology.breakAt(square(), refs([0, 2]));

    expect(opened[0]?.closed).toBe(false);
    expect(PathModel.serialize(opened)).toBe("M10 10 L0 10 L0 0 L10 0 L10 10");
    expect(PathModel.serialize(PathNodeTopology.join(opened, refs([0, 0], [0, 4])))).toBe("M10 10 L0 10 L0 0 L10 0 Z");
  });

  it("connects two open contours at the chosen ends", () => {
    const joined = PathNodeTopology.join(PathModel.parse("M0 0 L10 0 M30 0 L20 0"), refs([0, 1], [1, 1]));

    expect(PathModel.serialize(joined)).toBe("M0 0 L10 0 L20 0 L30 0");
  });

  it("curves a straight segment and straightens it back", () => {
    const curved = PathNodeTopology.segmentsToCurves(square(), refs([0, 0], [0, 1]));

    expect(PathModel.serialize(curved)).toContain("C3.33 0 6.67 0 10 0");
    expect(PathModel.serialize(PathNodeTopology.segmentsToLines(curved, refs([0, 0], [0, 1])))).toBe(PathModel.serialize(square()));
  });

  it("drops a contour left with a single node", () => {
    expect(PathNodeTopology.deleteNodes(PathModel.parse("M0 0 L10 0 M20 0 L30 0"), refs([0, 1]))).toHaveLength(1);
  });
});

describe("PathNodeEditing", () => {
  it("swings the opposite handle of a smooth node and mirrors a symmetric one", () => {
    const smooth = PathNodeEditing.setType(PathModel.parse("M0 0 L10 10 L20 0"), refs([0, 1]), "smooth");
    const moved = PathNodeEditing.moveHandle(smooth, { contour: 0, node: 1 }, { side: "out", point: { x: 10, y: 20 } });
    const node = moved[0]?.nodes[1];

    expect(node?.in?.x).toBeCloseTo(10);
    expect(node?.in?.y).toBeLessThan(10);

    const symmetric = PathNodeEditing.moveHandle(PathNodeEditing.setType(smooth, refs([0, 1]), "symmetric"), { contour: 0, node: 1 }, { side: "out", point: { x: 14, y: 10 } });

    expect(symmetric[0]?.nodes[1]?.in).toEqual({ x: 6, y: 10 });
  });
});
