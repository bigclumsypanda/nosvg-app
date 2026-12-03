import { describe, expect, it } from "vitest";

import { PICTURE_MAGNIFIER } from "@/Application/Chat/Config/PictureMagnifierConfig";
import { PictureMagnifierView } from "@/Application/Chat/Images/PictureMagnifierView";

describe("PictureMagnifierView", () => {
  it("cuts the region from the original in reported coordinates and enlarges it, sharp once pixels become blocks", () => {
    const plan = PictureMagnifierView.plan({ width: 4000, height: 3000 }, { x: 640, y: 480, width: 64, height: 32 }, { width: 1280, height: 960 }, "raster");

    expect(plan.crop).toEqual({ x: 2000, y: 1500, width: 200, height: 100 });
    expect(plan.output).toEqual({ width: PICTURE_MAGNIFIER.outputSide, height: PICTURE_MAGNIFIER.outputSide / 2 });
    expect(plan.region).toEqual({ x: 640, y: 480, width: 64, height: 32 });
    expect(plan.zoom).toBe(16);
    expect(plan.crisp).toBe(true);
  });

  it("enlarges a small picture whole, keeps a region inside it and grows a tiny one to a readable minimum", () => {
    expect(PictureMagnifierView.plan({ width: 64, height: 48 }, null, { width: 64, height: 48 }, "raster")).toMatchObject({ output: { width: 1024, height: 768 }, zoom: 16 });

    const edge = PictureMagnifierView.plan({ width: 64, height: 48 }, { x: 60, y: 0, width: 1, height: 1 }, { width: 64, height: 48 }, "raster");

    expect(edge.crop).toEqual({ x: 56, y: 0, width: 8, height: 8 });
    expect(edge.output).toEqual({ width: 8 * PICTURE_MAGNIFIER.maxZoom, height: 8 * PICTURE_MAGNIFIER.maxZoom });
    expect(() => PictureMagnifierView.plan({ width: 64, height: 48 }, { x: 70, y: 0, width: 5, height: 5 }, { width: 64, height: 48 }, "raster")).toThrow(/outside the picture/);
  });

  it("draws an SVG region at the full output size however far it zooms", () => {
    const plan = PictureMagnifierView.plan({ width: 24, height: 24 }, { x: 10, y: 10, width: 1, height: 1 }, { width: 24, height: 24 }, "svg");

    expect(plan.output).toEqual({ width: 1024, height: 1024 });
    expect(plan.crisp).toBe(false);
  });
});
