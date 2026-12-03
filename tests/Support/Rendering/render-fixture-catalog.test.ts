import { describe, expect, it } from "vitest";

import { SubtreeSemanticExtractor } from "@/Application/Documents/Subtree/SubtreeSemanticExtractor";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import { getRenderFixture, readRenderFixtureBaseline, readRenderFixtureSvg, RENDER_COMPARISON_THRESHOLDS, RENDER_FIXTURES, renderFixtureManifest } from "@test/Rendering/render-fixture-catalog";

const REQUIRED_COVERAGE = [
  "gradients",
  "clips",
  "masks",
  "filters",
  "nested transforms",
  "semantic parameters",
  "text/font warnings",
  "subtree export",
] as const;

describe("render regression fixture catalog", () => {
  it("keeps all representative fixtures bounded and intentionally covered", () => {
    expect(RENDER_FIXTURES.map((fixture) => fixture.id)).toEqual(["small", "medium", "large"]);

    for (const fixture of RENDER_FIXTURES) {
      const svg = readRenderFixtureSvg(fixture);
      expect(new TextEncoder().encode(svg).byteLength).toBeLessThanOrEqual(fixture.maxInputBytes);
      expect(fixture.width * fixture.height).toBeLessThanOrEqual(fixture.maxPixels);
      expect(fixture.coverage).toEqual(expect.arrayContaining([...REQUIRED_COVERAGE]));
      expect(svg).toContain(`data-nosvg-id="${fixture.subtreeLayerId}"`);
    }
  });

  it("contains semantic parameter bindings that target real fixture elements", () => {
    for (const fixture of RENDER_FIXTURES) {
      const svg = readRenderFixtureSvg(fixture);
      const parameters = fixture.semanticLayers.flatMap((layer) => layer.parameters);
      expect(parameters.length).toBeGreaterThan(0);

      for (const parameter of parameters) {
        expect(svg).toContain(`id="${parameter.element}"`);
        expect(svg).toContain(parameter.attribute);
      }
    }
  });

  it("keeps a canonical PNG beside every source fixture", () => {
    for (const fixture of RENDER_FIXTURES) {
      expect(readRenderFixtureBaseline(fixture).slice(0, 8)).toEqual(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));
    }
  });

  it("extracts each representative subtree without dangling fixture references", () => {
    for (const fixture of RENDER_FIXTURES) {
      const svg = readRenderFixtureSvg(fixture);
      const result = SubtreeSemanticExtractor.extract({ artwork: svg, manifest: renderFixtureManifest(fixture), revision: 1 }, { layerIds: [fixture.subtreeLayerId], policy: "clean-export" });

      expect(SvgTreeParser.parse(result.svg).root.name).toBe("svg");
      expect(result.layerIds).toEqual([fixture.subtreeLayerId]);
      expect(result.warnings.some((warning) => warning.code === "reference.missing")).toBe(false);
      expect(result.warnings.some((warning) => warning.code === "selection.missing")).toBe(false);
    }
  });

  it("defines correctness thresholds independently from performance gates", () => {
    expect(RENDER_COMPARISON_THRESHOLDS.meanAbsChannelBudget).toBe(2);
    expect(RENDER_COMPARISON_THRESHOLDS.meanLumaBudget).toBe(2);
    expect(RENDER_COMPARISON_THRESHOLDS.changedPixelRatioBudget).toBeLessThan(0.1);
    expect(getRenderFixture("large").maxPixels).toBeLessThanOrEqual(1024 * 768);
  });
});
