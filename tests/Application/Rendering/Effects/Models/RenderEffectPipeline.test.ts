import { describe, expect, it } from "vitest";

import type { RenderEffectScene } from "@/Application/Rendering/Effects/Interfaces/RenderEffectScene";
import { MeasurementGridAxis } from "@/Application/Rendering/Effects/Models/MeasurementGridAxis";
import { RenderEffectPipeline } from "@/Application/Rendering/Effects/Models/RenderEffectPipeline";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

const SCENE: RenderEffectScene = {
  svg: '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="#0af"/></svg>',
  width: 400,
  height: 300,
  artwork: { x: 0, y: 0, width: 400, height: 300 },
  viewBox: { minX: 0, minY: 0, width: 800, height: 600 },
};

describe("RenderEffectPipeline", () => {
  it("leaves the scene untouched without effects", () => {
    expect(RenderEffectPipeline.apply(SCENE, undefined).scene).toBe(SCENE);
    expect(RenderEffectPipeline.apply(SCENE, []).reports).toEqual([]);
  });

  it("validates effect types and options", () => {
    expect(RenderEffectPipeline.validate([{ type: "grid", step: 50, color: "#FF00AA", opacity: 0.5 }])).toBeNull();
    expect(RenderEffectPipeline.validate([{ type: "blur" }])).toMatch(/type: grid/);
    expect(RenderEffectPipeline.validate([{ type: "grid", color: "red" }])).toMatch(/#RGB/);
    expect(RenderEffectPipeline.validate([{ type: "grid", step: 0 }])).toMatch(/positive/);
    expect(RenderEffectPipeline.validate("grid")).toMatch(/list/);
  });

  it("adds rulers outside the artwork and labels them in frame coordinates", () => {
    const { scene, reports } = RenderEffectPipeline.apply(SCENE, [{ type: "grid", step: 100 }]);

    expect(scene.width).toBe(422);
    expect(scene.height).toBe(322);
    expect(scene.artwork).toEqual({ x: 22, y: 22, width: 400, height: 300 });
    expect(scene.svg).toContain('viewBox="0 0 800 600" x="22" y="22" width="400" height="300"');
    expect(scene.svg).toContain('<line x1="72.5" y1="22" x2="72.5" y2="322"');
    expect(scene.svg).toContain(">800</text>");
    expect(scene.svg).toContain('rotate(-90)" text-anchor="middle">300</text>');
    expect(scene.svg).not.toContain("<?xml");
    expect(reports[0]).toMatchObject({ type: "grid", step: 100, artworkOffsetPx: { x: 22, y: 22 }, pixelsPerFrameUnit: 0.5 });
    expect(() => SvgTreeParser.parse(scene.svg)).not.toThrow();
  });

  it("coarsens a step whose lines would sit closer than a few pixels", () => {
    const { reports } = RenderEffectPipeline.apply(SCENE, [{ type: "grid", step: 1 }]);

    expect(reports[0]?.["step"]).toBe(12);
  });
});

describe("MeasurementGridAxis", () => {
  it("picks 1-2-5 steps and lists the values on the step", () => {
    expect(MeasurementGridAxis.niceStep(37)).toBe(50);
    expect(MeasurementGridAxis.niceStep(0.13)).toBeCloseTo(0.2);
    expect(MeasurementGridAxis.values(-15, 60, 20)).toEqual([-0, 20, 40]);
    expect(MeasurementGridAxis.format(0.1 + 0.2)).toBe("0.3");
  });
});

describe("layer labels", () => {
  const layers = [
    { id: "walls", name: "Walls", depth: 1, bounds: { x: 200, y: 300, width: 400, height: 200 } },
    { id: "door", name: "Door", depth: 2, bounds: { x: 360, y: 380, width: 80, height: 120 } },
  ];

  it("boxes and tags top-level layers by default and reports their frame bounds", () => {
    const { scene, reports } = RenderEffectPipeline.apply(SCENE, [{ type: "labels" }], { layers: () => layers });

    expect(scene.width).toBe(400);
    expect(scene.svg).toContain('<rect x="100.5" y="150.5" width="199" height="99" fill="none"');
    expect(scene.svg).toContain(">walls</text>");
    expect(scene.svg).not.toContain(">door</text>");
    expect(reports[0]).toMatchObject({ type: "labels", layers: [{ id: "walls", bounds: { x: 200, y: 300, width: 400, height: 200 } }] });
  });

  it("labels nested layers with depth and exactly the requested ids with ids", () => {
    expect(RenderEffectPipeline.apply(SCENE, [{ type: "labels", depth: 2 }], { layers: () => layers }).scene.svg).toContain(">door</text>");
    expect(RenderEffectPipeline.apply(SCENE, [{ type: "labels", ids: ["door"] }], { layers: () => layers }).scene.svg).not.toContain(">walls</text>");
    expect(RenderEffectPipeline.validate([{ type: "labels", depth: 0 }])).toMatch(/depth/);
  });

  it("skips layers outside a region's view", () => {
    const region: RenderEffectScene = { ...SCENE, viewBox: { minX: 340, minY: 360, width: 120, height: 90 } };
    const roof = { id: "roof", name: "Roof", depth: 1, bounds: { x: 150, y: 150, width: 500, height: 150 } };
    const { scene, reports } = RenderEffectPipeline.apply(region, [{ type: "labels", depth: 2 }], { layers: () => [...layers, roof] });

    expect(scene.svg).not.toContain(">roof</text>");
    expect(reports[0]).toMatchObject({ layers: [{ id: "walls" }, { id: "door" }] });
  });

  it("stacks on top of the grid, in the grid's shifted artwork space", () => {
    const { scene } = RenderEffectPipeline.apply(SCENE, [{ type: "grid" }, { type: "labels" }], { layers: () => layers });

    expect(scene.svg).toContain('<rect x="122.5" y="172.5"');
    expect(SvgTreeParser.parse(scene.svg).root.name).toBe("svg");
  });
});

describe("shape highlight", () => {
  const artwork: RenderEffectScene = {
    ...SCENE,
    svg:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><g data-nosvg-id="sleeves" fill="#000"><path id="sleeve-line" d="M0 0H10V10Z"/><path id="coat-line" d="M20 0H30V10Z" opacity="0.5"/></g></svg>',
  };

  it("paints the named shape, fades the rest of the artwork and leaves the grid alone", () => {
    const { scene, reports } = RenderEffectPipeline.apply(artwork, [{ type: "grid" }, { type: "highlight", shapes: ["sleeve-line", "gone"] }]);

    expect(scene.svg).toContain('id="sleeve-line" d="M0 0H10V10Z" fill="#E5007A"');
    expect(scene.svg).toContain('id="coat-line" d="M20 0H30V10Z" opacity="0.125"');
    expect(scene.svg).toContain('opacity="0.55"');
    expect(scene.svg).not.toContain("0.1375");
    expect(reports[1]).toMatchObject({ type: "highlight", shapes: [{ id: "sleeve-line", box: { x: 0, y: 0, width: 10, height: 10 }, width: 2.9 }], missing: ["gone"] });
    expect(RenderEffectPipeline.validate([{ type: "highlight", shapes: [] }])).toMatch(/highlight shapes/);
  });
});
