import { describe, expect, it } from "vitest";

import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { LayerRasterVariants } from "@/Views/Models/Editor/Workspace/Canvas/LayerRasterVariants";
import { fixtureManifest } from "@test/TransactionFixtures";

function manifest(layers: NoSvgManifest["layers"]): NoSvgManifest
{
  return { ...fixtureManifest(), layers };
}

describe("LayerRasterVariants", () => {
  it("hides the dragged layer in one raster and isolates it in the other", () => {
    const artwork = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g id="a"/><g id="b"/></svg>';
    const variants = LayerRasterVariants.build({ content: { artwork, manifest: manifest({}) }, paths: [[1]], sortingLayers: [] });

    expect(variants.without).toContain('<g id="b" display="none"/>');
    expect(variants.without).toContain('<g id="a"/>');
    expect(variants.only).toContain('<g id="a" visibility="hidden"/>');
    expect(variants.only).toContain('<g id="b" visibility="visible"/>');
    expect(variants.only).toMatch(/<svg(?![^>]*visibility)[^>]*>/);
  });

  it("paints both rasters in sorting-layer order", () => {
    const artwork = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g data-nosvg-id="a"/><g data-nosvg-id="b"/></svg>';
    const content = { artwork, manifest: manifest({ a: { name: "A", sortingLayer: "front" }, b: { name: "B" } }) };
    const variants = LayerRasterVariants.build({ content, paths: [[0]], sortingLayers: [{ id: "default", name: "Default" }, { id: "front", name: "Front" }] });

    expect(variants.without.indexOf('data-nosvg-id="b"')).toBeLessThan(variants.without.indexOf('data-nosvg-id="a"'));
    expect(variants.only.indexOf('data-nosvg-id="b"')).toBeLessThan(variants.only.indexOf('data-nosvg-id="a"'));
  });
});
