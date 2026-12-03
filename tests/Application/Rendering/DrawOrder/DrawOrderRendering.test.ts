import { describe, expect, it } from "vitest";

import { DrawOrderRendering } from "@/Application/Rendering/DrawOrder/DrawOrderRendering";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { FIXTURE_ARTWORK, fixtureManifest } from "@test/TransactionFixtures";

const SORTING_LAYERS = [{ id: "default", name: "Default" }, { id: "front", name: "Front" }];

describe("DrawOrderRendering", () => {
  it("hands unsorted artwork back byte-identical without parsing it", () => {
    const manifest = fixtureManifest();

    expect(DrawOrderRendering.markup(FIXTURE_ARTWORK, manifest, SORTING_LAYERS)).toBe(FIXTURE_ARTWORK);
  });

  it("puts a layer in a front sorting layer after the rest of the frame", () => {
    const manifest = fixtureManifest();
    const sorted = { ...manifest, layers: { ...manifest.layers, "wall-body": { name: "Wall body", sortingLayer: "front" } } };
    const svg = DrawOrderRendering.markup(FIXTURE_ARTWORK, sorted, SORTING_LAYERS);

    expect(svg.indexOf('data-nosvg-id="wall-body"')).toBeGreaterThan(svg.indexOf('data-nosvg-id="window-glass"'));
  });

  it("expands a split layer into its shells so exports keep every part", () => {
    const manifest = fixtureManifest();
    const sorted: NoSvgManifest = { ...manifest, layers: { ...manifest.layers, door: { name: "Door", sortingLayer: "front" } } };
    const painted = DrawOrderRendering.document({ artwork: FIXTURE_ARTWORK, manifest: sorted, revision: 3 }, SORTING_LAYERS);

    expect(painted.document.revision).toBe(3);
    expect(DrawOrderRendering.expandIds(["wall"], painted.aliases)).toEqual(["wall", "wall.2"]);
    expect(painted.document.manifest.layers["wall.2"]?.name).toBe(manifest.layers["wall"]?.name);
  });
});
