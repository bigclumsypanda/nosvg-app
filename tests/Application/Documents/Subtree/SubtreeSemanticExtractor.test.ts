import { describe, expect, it } from "vitest";

import { SubtreeSemanticExtractor } from "@/Application/Documents/Subtree/SubtreeSemanticExtractor";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { fixtureManifest, makeEngine } from "@test/TransactionFixtures";

const HOUSE_WITH_REFERENCES = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 200 120" preserveAspectRatio="none">
  <defs>
    <linearGradient id="door-gradient" href="#base-gradient"/>
    <linearGradient id="base-gradient"><stop offset="0" stop-color="#6b4a2b"/><stop offset="1" stop-color="#3b2414"/></linearGradient>
    <linearGradient id="shared-gradient"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#9bd"/></linearGradient>
    <linearGradient id="metal-gradient" href="#metal-base"/>
    <linearGradient id="metal-base"><stop offset="0" stop-color="#eee"/><stop offset="1" stop-color="#666"/></linearGradient>
    <mask id="door-mask"><rect id="mask-shape" x="0" y="0" width="40" height="60" fill="#fff"/></mask>
    <filter id="door-shadow"><feGaussianBlur stdDeviation="2"/></filter>
    <symbol id="handle-symbol"><circle id="handle-dot" cx="2" cy="2" r="2" fill="url(#metal-gradient)"/></symbol>
  </defs>
  <g id="house" transform="translate(10 5)" fill="#fff" stroke="url(#shared-gradient)" stroke-width="2">
    <rect data-nosvg-id="wall" id="wall" x="0" y="0" width="180" height="100" fill="#e8dcc8"/>
    <g data-nosvg-id="door" id="door" transform="scale(2)">
      <rect data-nosvg-id="door-panel" id="door-panel" x="10" y="10" width="20" height="30" fill="url(#door-gradient)" mask="url(#door-mask)" filter="url(#door-shadow)"/>
      <use id="handle-use" href="#handle-symbol" x="24" y="24"/>
    </g>
    <g data-nosvg-id="windows" id="windows">
      <rect data-nosvg-id="window-glass" id="window-glass" x="80" y="20" width="20" height="20" fill="url(#shared-gradient)"/>
    </g>
    <g data-nosvg-id="broken" id="broken"><rect x="140" y="20" width="5" height="5" fill="url(#missing-paint)"/></g>
  </g>
</svg>
`;

const DUPLICATE_SVG_IDS = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 10">
  <g data-nosvg-id="first" id="shared"><rect x="0" y="0" width="5" height="5"/></g>
  <g data-nosvg-id="second" id="shared"><rect x="10" y="0" width="5" height="5"/></g>
</svg>
`;

const EMPTY_SVG_WITHOUT_VIEWBOX = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg">
  <g data-nosvg-id="empty" id="empty"><rect width="0" height="0" fill="none"/></g>
</svg>
`;

const INNER_DEFS_ARTWORK = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <g data-nosvg-id="card" id="card">
    <defs>
      <linearGradient id="inner-gradient"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <pattern id="inner-pattern"><rect x="0" y="0" width="5" height="5" fill="url(#inner-gradient)"/></pattern>
      <mask id="inner-mask"><rect x="0" y="0" width="20" height="20" fill="url(#inner-gradient)"/></mask>
      <symbol id="inner-symbol"><rect x="0" y="0" width="5" height="5" fill="url(#inner-gradient)"/></symbol>
      <linearGradient id="unused-inner"><stop offset="0" stop-color="#f00"/></linearGradient>
    </defs>
    <rect data-nosvg-id="card-body" id="card-body" x="10" y="10" width="20" height="20" fill="url(#inner-gradient)"/>
    <rect data-nosvg-id="card-patterned" id="card-patterned" x="40" y="10" width="20" height="20" fill="url(#inner-pattern)" mask="url(#inner-mask)"/>
    <use data-nosvg-id="card-use" id="card-use" href="#inner-symbol" x="10" y="40"/>
  </g>
  <g data-nosvg-id="other" id="other"><rect data-nosvg-id="other-body" id="other-body" x="80" y="80" width="5" height="5" fill="#123"/></g>
</svg>
`;

function source(artwork = HOUSE_WITH_REFERENCES, revision = 9)
{
  return { artwork, manifest: fixtureManifest(), revision };
}

function localReferenceIds(svg: string): string[]
{
  return [
    ...[...svg.matchAll(/url\(\s*#([^\s)]+)\s*\)/g)].map((match) => match[1]!),
    ...[...svg.matchAll(/(?:href|xlink:href)="#([^"]+)"/g)].map((match) => match[1]!),
  ];
}

function outputIds(svg: string): Set<string>
{
  return new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]!));
}

describe("semantic subtree extraction", () => {
  it("isolates Door, preserves inherited context, and excludes unrelated layers", () => {
    const result = SubtreeSemanticExtractor.extract(source(), { layerIds: ["door"] });

    expect(result.revision).toBe(9);
    expect(result.layerIds).toEqual(["door"]);
    expect(result.layers).toEqual([{ id: "door", name: "Door" }]);
    expect(result.svg).toContain('data-nosvg-id="door"');
    expect(result.svg).toContain('id="door-panel"');
    expect(result.svg).toContain('id="shared-gradient"');
    expect(result.svg).toContain('fill="#fff"');
    expect(result.svg).toContain('transform="matrix(2 0 0 2 10 5)"');
    expect(result.svg).not.toContain('data-nosvg-id="windows"');
    expect(result.svg).not.toContain('id="window-glass"');
    expect(result.svg).not.toContain('id="wall"');
    expect(result.viewBox).toEqual({ minX: 30, minY: 25, width: 40, height: 60 });
    expect(result.bounds).toEqual({ x: 30, y: 25, width: 40, height: 60 });
  });

  it("recursively includes local definitions and leaves no dangling references", () => {
    const result = SubtreeSemanticExtractor.extract(source(), { layerIds: ["door"] });
    const ids = outputIds(result.svg);

    expect(result.svg).toContain('id="door-gradient"');
    expect(result.svg).toContain('id="base-gradient"');
    expect(result.svg).toContain('id="door-mask"');
    expect(result.svg).toContain('id="handle-symbol"');
    expect(result.svg).toContain('id="metal-gradient"');
    expect(result.svg).toContain('id="metal-base"');
    expect(localReferenceIds(result.svg).every((id) => ids.has(id))).toBe(true);
  });

  it("terminates safely on cyclic definition references", () => {
    const cyclicArtwork = HOUSE_WITH_REFERENCES.replace(
      '<linearGradient id="base-gradient"><stop offset="0" stop-color="#6b4a2b"/><stop offset="1" stop-color="#3b2414"/></linearGradient>',
      '<linearGradient id="base-gradient" href="#door-gradient"/>',
    );

    const result = SubtreeSemanticExtractor.extract(source(cyclicArtwork), { layerIds: ["door"] });

    expect(result.warnings.some((warning) => warning.code === "reference.cycle")).toBe(true);
    expect(localReferenceIds(result.svg).every((id) => outputIds(result.svg).has(id))).toBe(true);
  });

  it("deduplicates shared definitions and drops descendant selection roots", () => {
    const result = SubtreeSemanticExtractor.extract(source(), {
      layerIds: ["door", "door-panel", "windows"],
      policy: "clean-export",
    });

    expect(result.layerIds).toEqual(["door", "windows"]);
    expect(result.svg.match(/id="shared-gradient"/g)).toHaveLength(1);
    expect(result.svg).not.toContain("data-nosvg-id");
    expect(result.viewBox).toEqual({ minX: 30, minY: 25, width: 80, height: 60 });
  });

  it("stacks a multi-layer selection in paint order, not click order", () => {
    const result = SubtreeSemanticExtractor.extract(source(), {
      layerIds: ["windows", "broken", "door"],
      policy: "clean-export",
    });

    expect(result.layerIds).toEqual(["door", "windows", "broken"]);
    const svg = result.svg;
    expect(svg.indexOf('id="door-panel"')).toBeGreaterThanOrEqual(0);
    expect(svg.indexOf('id="door-panel"')).toBeLessThan(svg.indexOf('id="window-glass"'));
  });

  it("warns and renames duplicate SVG ids across selected roots", () => {
    const result = SubtreeSemanticExtractor.extract(source(DUPLICATE_SVG_IDS), {
      layerIds: ["first", "second"],
      policy: "clean-export",
    });

    expect(result.warnings.some((warning) => warning.code === "reference.duplicate")).toBe(true);
    expect(result.svg).toContain('id="shared"');
    expect(result.svg).toContain('id="shared-2"');
  });

  it("warns when marker or filter extents are outside canonical geometry bounds", () => {
    const result = SubtreeSemanticExtractor.extract(source(), { layerIds: ["door"] });

    expect(result.warnings.some((warning) => warning.code === "bounds.approximate")).toBe(true);
  });

  it("falls back to a safe viewBox for zero-area content without a source viewBox", () => {
    const result = SubtreeSemanticExtractor.extract(source(EMPTY_SVG_WITHOUT_VIEWBOX), {
      layerIds: ["empty"],
    });

    expect(result.viewBox).toEqual({ minX: 0, minY: 0, width: 1, height: 1 });
    expect(result.warnings.some((warning) => warning.code === "viewbox.fallback")).toBe(true);
  });

  it("removes private metadata in clean export while retaining compact semantic ids for AI", () => {
    const ai = SubtreeSemanticExtractor.extract(source(), { layerIds: ["door"], policy: "ai" });

    const clean = SubtreeSemanticExtractor.extract(source(), {
      layerIds: ["door"],
      policy: "clean-export",
    });

    expect(ai.svg).toContain('data-nosvg-id="door"');
    expect(clean.svg).not.toContain("data-nosvg-id");
    expect(ai.svg).not.toContain("<!--");
    expect(clean.svg).not.toContain("<metadata");
    expect(ai.svg.split("\n")).toHaveLength(2);
  });

  it("reports missing references without mutating the source subtree", () => {
    const engine = makeEngine();
    const beforeArtwork = engine.artwork;
    const beforeRevision = engine.revision;

    const result = SubtreeSemanticExtractor.extract({
      artwork: engine.treeState().artwork,
      manifest: engine.treeState().manifest,
      revision: beforeRevision,
    }, { layerIds: ["door"] });

    expect(result.svg).toContain('data-nosvg-id="door"');
    expect(engine.artwork).toBe(beforeArtwork);
    expect(engine.revision).toBe(beforeRevision);

    const broken = SubtreeSemanticExtractor.extract(source(), { layerIds: ["broken"] });
    expect(broken.warnings.some((warning) => warning.code === "reference.missing")).toBe(true);
    expect(broken.svg).not.toContain("missing-paint");
  });

  it("exposes advisory size metadata without truncating valid SVG", () => {
    const result = SubtreeSemanticExtractor.extract(source(), { layerIds: ["door"], maxBytes: 1 });

    expect(result.sizeExceeded).toBe(true);
    expect(result.estimatedBytes).toBeGreaterThan(1);
    expect(result.svg).toContain("<svg");
    expect(result.warnings.some((warning) => warning.code === "size.exceeded")).toBe(true);
  });

  it("accepts canonical artwork strings as a read-only source", () => {
    const result = SubtreeSemanticExtractor.extract(source(SvgSerializer.serialize(SvgTreeParser.parse(HOUSE_WITH_REFERENCES))), {
      layerIds: ["windows"],
      padding: 5,
    });

    expect(result.viewBox).toEqual({ minX: 85, minY: 20, width: 30, height: 30 });
    expect(SvgTreeParser.parse(result.svg).root.name).toBe("svg");
  });

  it("preserves inner defs owned by the selection with no dangling references", () => {
    const result = SubtreeSemanticExtractor.extract(source(INNER_DEFS_ARTWORK), { layerIds: ["card"] });
    const ids = outputIds(result.svg);
    const refs = localReferenceIds(result.svg);

    expect(result.svg).toContain('id="inner-gradient"');
    expect(result.svg).toContain('id="inner-pattern"');
    expect(result.svg).toContain('id="inner-mask"');
    expect(result.svg).toContain('id="inner-symbol"');
    expect(result.svg).toContain("<defs>");
    expect(refs.every((id) => ids.has(id))).toBe(true);
    expect(result.svg.match(/id="inner-gradient"/g)).toHaveLength(1);
    expect(result.svg).not.toContain('data-nosvg-id="other"');
  });

  it("keeps unused inner defs inline and resolves nested mask/symbol references", () => {
    const result = SubtreeSemanticExtractor.extract(source(INNER_DEFS_ARTWORK), { layerIds: ["card"] });
    const ids = outputIds(result.svg);

    expect(result.svg).toContain('id="unused-inner"');
    expect(localReferenceIds(result.svg).every((id) => ids.has(id))).toBe(true);
    expect(SvgTreeParser.parse(result.svg).root.name).toBe("svg");
  });
});
