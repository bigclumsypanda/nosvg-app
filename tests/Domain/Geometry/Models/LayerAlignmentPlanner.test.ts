import { describe, expect, it } from "vitest";

import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { LayerAlignmentPlanner } from "@/Domain/Geometry/Models/LayerAlignmentPlanner";
import { SvgTransformAttribute } from "@/Domain/Geometry/Models/SvgTransformAttribute";
import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";
import { OperationApplier } from "@/Domain/Transactions/Operations/Models/OperationApplier";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { fixtureManifest } from "@test/TransactionFixtures";

const ARTWORK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
  + '<g data-nosvg-id="base" id="base">'
  + '<g data-nosvg-id="body" id="body"><rect x="20" y="60" width="60" height="30"/></g>'
  + '<g data-nosvg-id="head" id="head"><rect x="0" y="10" width="20" height="20"/></g>'
  + '<g data-nosvg-id="bar-a" id="bar-a"><rect x="0" y="0" width="10" height="4"/></g>'
  + '<g data-nosvg-id="bar-b" id="bar-b"><rect x="12" y="0" width="10" height="4"/></g>'
  + '<g data-nosvg-id="bar-c" id="bar-c"><rect x="60" y="0" width="10" height="4"/></g>'
  + "</g></svg>";

function tree(): SvgTree
{
  return SvgTreeParser.parse(ARTWORK);
}

function target(source: SvgTree, id: string)
{
  const resolved = SvgNavigation.resolveTarget(source, id);

  if (resolved === undefined) {
    throw new Error(`missing layer '${id}'`);
  }

  return { id, path: resolved.path, locked: false };
}

function boundsAfter(source: SvgTree, operations: readonly ReturnType<typeof LayerAlignmentPlanner.plan>["operations"][number][], id: string)
{
  let state: DocumentState = { revision: 1, artwork: source, manifest: fixtureManifest(), preview: null, references: {} };

  for (const operation of operations) {
    state = OperationApplier.apply(state, operation);
  }

  const resolved = SvgNavigation.resolveTarget(state.artwork, id);

  if (resolved === undefined) {
    throw new Error(`missing layer '${id}'`);
  }

  return BoundsMeasure.forPath(state.artwork, resolved.path).bounds;
}

describe("LayerAlignmentPlanner", () => {
  it("centers a layer over another one exactly", () => {
    const source = tree();
    const body = BoundsMeasure.forPath(source, target(source, "body").path).bounds;

    const plan = LayerAlignmentPlanner.plan(source, {
      targets: [target(source, "head")],
      reference: body!,
      align: "horizontal-center",
    });

    expect(plan.movedIds).toEqual(["head"]);
    const head = boundsAfter(source, plan.operations, "head");
    expect(head!.x + head!.width / 2).toBeCloseTo(body!.x + body!.width / 2, 6);
    expect(head!.y).toBeCloseTo(10, 6);
  });

  it("spreads layers with equal gaps and leaves the outermost ones alone", () => {
    const source = tree();
    const targets = ["bar-a", "bar-b", "bar-c"].map((id) => target(source, id));

    const plan = LayerAlignmentPlanner.plan(source, {
      targets,
      reference: { x: 0, y: 0, width: 100, height: 100 },
      distribute: "horizontal",
    });

    const a = boundsAfter(source, plan.operations, "bar-a");
    const b = boundsAfter(source, plan.operations, "bar-b");
    const c = boundsAfter(source, plan.operations, "bar-c");
    expect(a!.x).toBeCloseTo(0, 6);
    expect(c!.x).toBeCloseTo(60, 6);
    expect(b!.x - (a!.x + a!.width)).toBeCloseTo(c!.x - (b!.x + b!.width), 6);
  });

  it("aligns on one axis while distributing on the other", () => {
    const source = tree();
    const targets = ["bar-a", "bar-b", "bar-c"].map((id) => target(source, id));

    const plan = LayerAlignmentPlanner.plan(source, {
      targets,
      reference: { x: 0, y: 0, width: 100, height: 100 },
      align: "vertical-center",
      distribute: "horizontal",
    });

    const b = boundsAfter(source, plan.operations, "bar-b");
    expect(b!.y + b!.height / 2).toBeCloseTo(50, 6);
  });

  it("composes onto an existing transform instead of replacing it", () => {
    const source = tree();
    const head = target(source, "head");
    const before = BoundsMeasure.forPath(source, head.path).bounds;

    const plan = LayerAlignmentPlanner.plan(source, {
      targets: [head],
      reference: { x: 0, y: 0, width: 100, height: 100 },
      align: "right",
    });

    const operation = plan.operations[0];

    expect(operation?.type).toBe("set_transform");
    const after = boundsAfter(source, plan.operations, "head");
    expect(after!.x + after!.width).toBeCloseTo(100, 6);
    expect(after!.width).toBeCloseTo(before!.width, 6);
    const matrix = SvgTransformAttribute.parse((operation as { transform: string }).transform);
    expect([matrix.a, matrix.b, matrix.c, matrix.d]).toEqual([1, 0, 0, 1]);
  });

  it("plans nothing for a selection that is already aligned", () => {
    const source = tree();
    const body = target(source, "body");
    const bounds = BoundsMeasure.forPath(source, body.path).bounds;

    expect(LayerAlignmentPlanner.plan(source, { targets: [body], reference: bounds!, align: "left" }).operations).toEqual([]);
  });

  it("refuses locked layers and empty requests", () => {
    const source = tree();
    const locked = { ...target(source, "head"), locked: true };

    expect(() => LayerAlignmentPlanner.plan(source, { targets: [locked], reference: { x: 0, y: 0, width: 1, height: 1 }, align: "left" })).toThrow(RangeError);
    expect(() => LayerAlignmentPlanner.plan(source, { targets: [target(source, "head")], reference: { x: 0, y: 0, width: 1, height: 1 } })).toThrow(RangeError);
  });
});
