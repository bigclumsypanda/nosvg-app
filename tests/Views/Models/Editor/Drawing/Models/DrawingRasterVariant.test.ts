import { describe, expect, it } from "vitest";

import { DrawingRasterVariant } from "@/Views/Models/Editor/Drawing/Models/DrawingRasterVariant";

const ARTWORK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
  + '<g data-nosvg-id="base" id="base">'
  + '<g data-nosvg-id="art" id="art"><rect x="0" y="0" width="10" height="10"/></g>'
  + '<g data-nosvg-id="sketch" id="sketch"><path d="M0 0L10 10"/></g>'
  + "</g></svg>";

describe("DrawingRasterVariant", () => {
  it("hides only the sketch layer", () => {
    const hidden = DrawingRasterVariant.hideLayer(ARTWORK, "sketch");

    expect(hidden).toContain('data-nosvg-id="sketch" id="sketch" display="none"');
    expect(hidden).toContain('data-nosvg-id="art"');
    expect(hidden).not.toContain('data-nosvg-id="art" id="art" display="none"');
  });

  it("leaves the artwork untouched when the layer is gone", () => {
    expect(DrawingRasterVariant.hideLayer(ARTWORK, "missing")).toBe(ARTWORK);
  });

  it("degrades to the input rather than breaking the raster", () => {
    expect(DrawingRasterVariant.hideLayer("<svg", "sketch")).toBe("<svg");
  });
});
