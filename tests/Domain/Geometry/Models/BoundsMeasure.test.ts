import { describe, expect, it } from "vitest";

import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

const SELECTION_ARTWORK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="parent" transform="translate(10 20)"><rect data-nosvg-id="fill" x="0" y="0" width="10" height="10" fill="#fff" stroke="#000" stroke-width="2"/><g data-nosvg-id="child" transform="scale(2)"><rect x="0" y="0" width="5" height="5" fill="#fff"/></g></g><defs><rect x="1000" y="1000" width="20" height="20" fill="#fff"/></defs></svg>';

describe("BoundsMeasure", () => {
  it("uses root-space fill plus stroke bounds and excludes defs", () => {
    const tree = SvgTreeParser.parse(SELECTION_ARTWORK);
    const parent = BoundsMeasure.forPath(tree, [0]);
    const fillOnly = BoundsMeasure.forPath(tree, [0], { includeStroke: false });

    expect(parent.bounds).toEqual({ x: 9, y: 19, width: 12, height: 12 });
    expect(fillOnly.bounds).toEqual({ x: 10, y: 20, width: 10, height: 10 });
    expect(parent.semantics.coordinateSpace).toBe("root-user-space");
    expect(parent.semantics.includes.markers).toBe(false);
  });

  it("normalizes parent-plus-descendant selection before union bounds", () => {
    const tree = SvgTreeParser.parse(SELECTION_ARTWORK);
    const selection = BoundsMeasure.forSelection(tree, { paths: [[0], [0, 1]] });

    expect(BoundsMeasure.normalizeSelectionPaths([[0, 1], [0], [0, 1]])).toEqual([[0]]);
    expect(selection.bounds).toEqual({ x: 9, y: 19, width: 12, height: 12 });
  });

  it("produces deterministic export and AI bounds summaries", () => {
    const fitted = BoundsMeasure.fitForExport({ x: 10, y: -2, width: 3, height: 4 }, 1);
    expect(fitted).toEqual({ x: 9, y: -3, width: 5, height: 6 });

    expect(BoundsMeasure.summarize({ x: 1.23456, y: -0.00001, width: 9.87654, height: 2 }, 3)).toEqual({
      x: 1.235,
      y: 0,
      width: 9.877,
      height: 2,
    });

    expect(BoundsMeasure.summarize(null)).toBeNull();
  });

  it("handles mirrored transforms and tiny/large valid units", () => {
    const tree = SvgTreeParser.parse(
      '<svg xmlns="http://www.w3.org/2000/svg"><g transform="translate(10 0) scale(-2 3)"><rect x="0.000001" y="0.000001" width="1000000" height="0.000001" fill="#fff"/></g></svg>',
    );

    const bounds = BoundsMeasure.forPath(tree, [0]);

    expect(bounds.bounds?.x).toBeCloseTo(-1999990, 5);
    expect(bounds.bounds?.width).toBeCloseTo(2000000, 5);
  });

  it("reports stroked degenerate spines instead of null bounds", () => {
    const tree = SvgTreeParser.parse(
      '<svg xmlns="http://www.w3.org/2000/svg"><g><line x1="0" y1="5" x2="10" y2="5" stroke="#000" stroke-width="2"/><line x1="3" y1="0" x2="3" y2="8" stroke="#000" stroke-width="4"/><rect x="0" y="0" width="10" height="0" fill="#fff" stroke="#000" stroke-width="2"/></g></svg>',
    );

    const horizontal = BoundsMeasure.forPath(tree, [0, 0]);
    const vertical = BoundsMeasure.forPath(tree, [0, 1]);
    const flatRect = BoundsMeasure.forPath(tree, [0, 2]);

    expect(horizontal.bounds).toEqual({ x: -1, y: 4, width: 12, height: 2 });
    expect(vertical.bounds).toEqual({ x: 1, y: -2, width: 4, height: 12 });
    expect(flatRect.bounds).toEqual({ x: -1, y: -1, width: 12, height: 2 });
  });

  it("unions selections across differently transformed parents", () => {
    const tree = SvgTreeParser.parse(
      '<svg xmlns="http://www.w3.org/2000/svg"><g transform="translate(10 0)"><rect x="0" y="0" width="10" height="10" fill="#fff"/></g><g transform="scale(2) rotate(90)"><rect x="0" y="0" width="5" height="5" fill="#fff"/></g></svg>',
    );

    const first = BoundsMeasure.forPath(tree, [0]);
    const second = BoundsMeasure.forPath(tree, [1]);
    const selection = BoundsMeasure.forSelection(tree, { paths: [[0], [1]] });

    expect(first.bounds).toEqual({ x: 10, y: 0, width: 10, height: 10 });
    expect(selection.bounds).toEqual(BoundsMeasure.union([first.bounds, second.bounds]));
    expect(selection.bounds).toEqual(BoundsMeasure.union([second.bounds, first.bounds]));
  });
});
