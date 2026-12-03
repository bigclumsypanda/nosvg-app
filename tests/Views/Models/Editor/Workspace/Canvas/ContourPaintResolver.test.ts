import { describe, expect, it } from "vitest";

import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { CONTOUR_INITIAL_PAINT } from "@/Views/Models/Editor/Workspace/Canvas/Config/LayerOutlineConfig";
import { ContourPaintResolver } from "@/Views/Models/Editor/Workspace/Canvas/ContourPaintResolver";

function element(markup: string): SvgElement
{
  return SvgTreeParser.parseFragment(markup) as SvgElement;
}

describe("ContourPaintResolver", () => {
  it("fills an element with nothing set, like SVG", () => {
    const paint = ContourPaintResolver.inherit(CONTOUR_INITIAL_PAINT, element("<rect/>"));

    expect(ContourPaintResolver.isFilled(paint)).toBe(true);
    expect(ContourPaintResolver.isStroked(paint)).toBe(false);
  });

  it("inherits fill=none and the stroke from an enclosing group", () => {
    const group = ContourPaintResolver.inherit(CONTOUR_INITIAL_PAINT, element('<g fill="none" stroke="#000" stroke-width="4"/>'));
    const path = ContourPaintResolver.inherit(group, element('<path d="M0 0L1 1"/>'));

    expect(ContourPaintResolver.isFilled(path)).toBe(false);
    expect(ContourPaintResolver.isStroked(path)).toBe(true);
    expect(path.strokeWidth).toBe(4);
  });

  it("lets inline style override and ignores inherit keywords", () => {
    const parent = { fill: "none", stroke: "red", strokeWidth: 2 };
    const paint = ContourPaintResolver.inherit(parent, element('<circle style="fill: #fff; stroke-width: 0" stroke="inherit"/>'));

    expect(paint).toEqual({ fill: "#fff", stroke: "red", strokeWidth: 0 });
    expect(ContourPaintResolver.isStroked(paint)).toBe(false);
  });
});
