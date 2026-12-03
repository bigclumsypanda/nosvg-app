import { describe, expect, it } from "vitest";

import type { TransformSelectionTarget } from "@/Domain/Geometry/Interfaces/TransformSelectionTarget";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { SvgTransformAttribute } from "@/Domain/Geometry/Models/SvgTransformAttribute";
import { TransformManipulation } from "@/Domain/Geometry/Models/TransformManipulation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

const ARTWORK =
  '<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="parent" transform="translate(10 20)"><g data-nosvg-id="child" transform="scale(2)"><rect x="0" y="0" width="10" height="10" fill="#fff"/></g></g><g data-nosvg-id="sibling" transform="translate(50 0)"><rect x="0" y="0" width="10" height="10" fill="#fff"/></g></svg>';

function target(id: string, path: number[], locked = false): TransformSelectionTarget
{
  return { id, path, locked };
}

describe("semantic transform manipulation", () => {
  it("translates a nested root in document space without baking its path", () => {
    const tree = SvgTreeParser.parse(ARTWORK);
    const selection = TransformManipulation.selection(tree, [target("child", [0, 0])]);
    expect(selection).not.toBeNull();

    const operations = TransformManipulation.operations(tree, selection!, {
      translation: { x: 5, y: -3 },
    });

    const operation = operations[0];
    expect(operation?.type).toBe("set_transform");

    if (operation?.type !== "set_transform") {
      return;
    }

    const transform = SvgTransformAttribute.parse(operation.transform);
    const parentToRoot = BoundsMeasure.localToRootMatrix(tree, [0]);
    const nextOrigin = AffineMatrix.transformPoint(BoundsMeasure.localToRootMatrix(tree, [0, 0]), { x: 0, y: 0 });
    const movedOrigin = AffineMatrix.transformPoint(parentToRoot, AffineMatrix.transformPoint(transform, { x: 0, y: 0 }));

    expect(movedOrigin.x).toBeCloseTo(nextOrigin.x + 5);
    expect(movedOrigin.y).toBeCloseTo(nextOrigin.y - 3);

    expect(operations).toEqual([
      expect.objectContaining({ type: "set_transform", targetId: "child" }),
    ]);
  });

  it("normalizes ancestor and descendant selection to one root", () => {
    const tree = SvgTreeParser.parse(ARTWORK);

    const selection = TransformManipulation.selection(tree, [
      target("child", [0, 0]),
      target("parent", [0]),
    ]);

    expect(selection?.targets.map((item) => item.id)).toEqual(["parent"]);

    const operations = TransformManipulation.operations(tree, selection!, {
      rotation: 90,
    });

    expect(operations).toHaveLength(1);
  });

  it("applies one root-space scale to every multi-selection target", () => {
    const tree = SvgTreeParser.parse(ARTWORK);

    const selection = TransformManipulation.selection(tree, [
      target("child", [0, 0]),
      target("sibling", [1]),
    ]);

    expect(selection).not.toBeNull();

    const operations = TransformManipulation.operations(tree, selection!, {
      scale: { x: 2, y: 1 },
      preserveAspectRatio: true,
    });

    expect(operations).toHaveLength(2);
    const first = operations[0];
    const second = operations[1];
    expect(first?.type).toBe("set_transform");
    expect(second?.type).toBe("set_transform");

    if (first?.type !== "set_transform" || second?.type !== "set_transform") {
      return;
    }

    expect(Number.isFinite(SvgTransformAttribute.parse(first.transform).a)).toBe(true);
    expect(Number.isFinite(SvgTransformAttribute.parse(second.transform).a)).toBe(true);
  });

  it("applies shared scale and rotation deltas to every multi-selection root", () => {
    const tree = SvgTreeParser.parse(ARTWORK);
    const targets = [target("child", [0, 0]), target("sibling", [1])];
    const selection = TransformManipulation.selection(tree, targets);
    expect(selection).not.toBeNull();

    if (selection === null) {
      return;
    }

    const scaleOperations = TransformManipulation.operations(tree, selection, {
      scale: { x: 1.5, y: 1.5 },
      preserveAspectRatio: true,
    });

    const rotationOperations = TransformManipulation.operations(tree, selection, { rotation: 30 });

    for (
      const [operations, expectedTargets] of [
        [scaleOperations, targets],
        [rotationOperations, targets],
      ] as const
    ) {
      const rootDeltas = expectedTargets.map((target) => {
        const operation = operations.find((candidate) => candidate.type === "set_transform" && candidate.targetId === target.id);

        if (operation?.type !== "set_transform") {
          throw new Error("missing transform operation");
        }

        const parentToRoot = BoundsMeasure.localToRootMatrix(tree, target.path.slice(0, -1));
        const currentToRoot = BoundsMeasure.localToRootMatrix(tree, target.path);

        return AffineMatrix.multiply(AffineMatrix.multiply(parentToRoot, SvgTransformAttribute.parse(operation.transform)), AffineMatrix.invert(currentToRoot));
      });

      const firstDelta = rootDeltas[0];
      expect(firstDelta).toBeDefined();

      for (const delta of rootDeltas.slice(1)) {
        expect(delta.a).toBeCloseTo(firstDelta!.a);
        expect(delta.b).toBeCloseTo(firstDelta!.b);
        expect(delta.c).toBeCloseTo(firstDelta!.c);
        expect(delta.d).toBeCloseTo(firstDelta!.d);
        expect(delta.e).toBeCloseTo(firstDelta!.e);
        expect(delta.f).toBeCloseTo(firstDelta!.f);
      }
    }
  });

  it("translates through a mirrored ancestor using inverse parent matrices", () => {
    const tree = SvgTreeParser.parse(
      '<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="mirror" transform="translate(100 0) scale(-1 1)"><g data-nosvg-id="child"><rect x="10" y="20" width="2" height="2" fill="#fff"/></g></g></svg>',
    );

    const targetRoot = target("child", [0, 0]);
    const selection = TransformManipulation.selection(tree, [targetRoot]);
    expect(selection).not.toBeNull();

    if (selection === null) {
      return;
    }

    const operation = TransformManipulation.operations(tree, selection, {
      translation: { x: 5, y: -3 },
    })[0];

    expect(operation?.type).toBe("set_transform");

    if (operation?.type !== "set_transform") {
      return;
    }

    const originalOrigin = AffineMatrix.transformPoint(BoundsMeasure.localToRootMatrix(tree, targetRoot.path), { x: 0, y: 0 });
    const movedOrigin = AffineMatrix.transformPoint(BoundsMeasure.localToRootMatrix(tree, [0]), AffineMatrix.transformPoint(SvgTransformAttribute.parse(operation.transform), { x: 0, y: 0 }));
    expect(movedOrigin.x).toBeCloseTo(originalOrigin.x + 5);
    expect(movedOrigin.y).toBeCloseTo(originalOrigin.y - 3);
  });

  it("keeps transforms finite for very small bounds", () => {
    const tree = SvgTreeParser.parse('<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="tiny"><rect width="0.000001" height="0.000001" fill="#fff"/></g></svg>');
    const selection = TransformManipulation.selection(tree, [target("tiny", [0])]);
    expect(selection?.bounds.width).toBeCloseTo(0.000001);

    if (selection === null) {
      return;
    }

    const operation = TransformManipulation.operations(tree, selection, {
      scale: { x: 2, y: 2 },
      preserveAspectRatio: true,
    })[0];

    expect(operation?.type).toBe("set_transform");

    if (operation?.type !== "set_transform") {
      return;
    }

    expect(Object.values(SvgTransformAttribute.parse(operation.transform)).every(Number.isFinite)).toBe(true);
  });

  it("does not create a transform selection for locked roots", () => {
    const tree = SvgTreeParser.parse(ARTWORK);
    expect(TransformManipulation.selection(tree, [target("parent", [0], true)])).toBeNull();
  });

  it("does not partially transform a selection containing a locked root", () => {
    const tree = SvgTreeParser.parse(ARTWORK);
    expect(TransformManipulation.selection(tree, [target("parent", [0], true), target("sibling", [1])])).toBeNull();
  });

  it("rejects a target whose stable id no longer matches its path", () => {
    const tree = SvgTreeParser.parse(ARTWORK);
    expect(TransformManipulation.selection(tree, [target("replaced", [0])])).toBeNull();
  });

  it("keeps a transform-origin pivot when an element is dragged", () => {
    const tree = SvgTreeParser.parse(
      '<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="wheel" transform="rotate(90)" transform-origin="15 15"><rect x="10" y="10" width="10" height="10"/></g></svg>',
    );

    const before = BoundsMeasure.forPath(tree, [0]).bounds!;
    const selection = TransformManipulation.selection(tree, [target("wheel", [0])]);
    const operation = TransformManipulation.operations(tree, selection!, { translation: { x: 5, y: 0 } })[0];

    expect(before.x).toBeCloseTo(10);
    expect(before.y).toBeCloseTo(10);

    if (operation?.type !== "set_transform") {
      throw new Error("expected a transform operation");
    }

    const moved = SvgTreeParser.parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="wheel" transform="${operation.transform}" transform-origin="15 15"><rect x="10" y="10" width="10" height="10"/></g></svg>`,
    );

    const after = BoundsMeasure.forPath(moved, [0]).bounds!;

    expect(after.x).toBeCloseTo(15);
    expect(after.y).toBeCloseTo(10);
    expect(after.width).toBeCloseTo(10);
  });
});
