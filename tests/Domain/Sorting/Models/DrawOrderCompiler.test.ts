import { describe, expect, it } from "vitest";

import type { LayerMetadata } from "@/Domain/Document/Interfaces/LayerMetadata";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { DrawOrderCompiler } from "@/Domain/Sorting/Models/DrawOrderCompiler";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { fixtureManifest } from "@test/TransactionFixtures";

const SORTING_LAYERS: readonly SortingLayer[] = [
  { id: "back", name: "Back" },
  { id: "default", name: "Default" },
  { id: "front", name: "Front" },
];

const CHARACTER = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">',
  '<defs><linearGradient id="g1"/></defs>',
  '<g data-nosvg-id="base" id="base">',
  '<g data-nosvg-id="hair" id="hair" transform="translate(5 0)">',
  '<path data-nosvg-id="hair-front" id="hair-front" d="M0 0h1"/>',
  '<path data-nosvg-id="hair-back" id="hair-back" d="M0 0h2"/>',
  "</g>",
  '<circle data-nosvg-id="head" id="head" r="10"/>',
  '<rect data-nosvg-id="body" id="body" width="4" height="4"/>',
  "</g>",
  "</svg>",
].join("");

function manifest(layers: Readonly<Record<string, Partial<LayerMetadata>>>): NoSvgManifest
{
  const names = ["base", "hair", "hair-front", "hair-back", "head", "body"];
  const records: Record<string, LayerMetadata> = {};

  for (const id of names) {
    records[id] = { name: id, ...layers[id] };
  }

  return { ...fixtureManifest(), layers: records };
}

function paintOrder(svg: string): string[]
{
  return [...svg.matchAll(/<(?:path|circle|rect) data-nosvg-id="([^"]+)"/g)].map((match) => match[1] ?? "");
}

function compile(layers: Readonly<Record<string, Partial<LayerMetadata>>>, sortingLayers: readonly SortingLayer[] = SORTING_LAYERS)
{
  return DrawOrderCompiler.compile({ artwork: SvgTreeParser.parse(CHARACTER), manifest: manifest(layers), sortingLayers });
}

describe("DrawOrderCompiler", () => {
  it("returns the canonical tree untouched when no layer sets sorting", () => {
    const artwork = SvgTreeParser.parse(CHARACTER);
    const compiled = DrawOrderCompiler.compile({ artwork, manifest: manifest({}), sortingLayers: SORTING_LAYERS });

    expect(compiled.reordered).toBe(false);
    expect(compiled.artwork).toBe(artwork);
  });

  it("keeps tree order when sorting settings do not change anything", () => {
    const compiled = compile({ hair: { sortingLayer: "default", sortingOrder: 0 } });

    expect(compiled.reordered).toBe(false);
    expect(paintOrder(SvgSerializer.serialize(compiled.artwork))).toEqual(["hair-front", "hair-back", "head", "body"]);
  });

  it("paints a group's parts in different sorting layers around a sibling", () => {
    const compiled = compile({ "hair-back": { sortingLayer: "back" }, "hair-front": { sortingLayer: "front" } });
    const svg = SvgSerializer.serialize(compiled.artwork);

    expect(compiled.reordered).toBe(true);
    expect(paintOrder(svg)).toEqual(["hair-back", "head", "body", "hair-front"]);
    expect(svg.match(/transform="translate\(5 0\)"/g)).toHaveLength(2);
    expect(svg.match(/ id="hair"/g)).toHaveLength(1);
    expect(compiled.aliases.get("hair")).toEqual(["hair.2"]);
    expect(compiled.manifest.layers["hair.2"]?.name).toBe("hair");
  });

  it("orders inside one sorting layer by order in layer, then by tree position", () => {
    const compiled = compile({ "hair-front": { sortingOrder: 5 }, body: { sortingOrder: -1 } });

    expect(paintOrder(SvgSerializer.serialize(compiled.artwork))).toEqual(["body", "hair-back", "head", "hair-front"]);
  });

  it("inherits the sorting of the parent layer", () => {
    const compiled = compile({ hair: { sortingLayer: "front" } });

    expect(paintOrder(SvgSerializer.serialize(compiled.artwork))).toEqual(["head", "body", "hair-front", "hair-back"]);
  });

  it("lets a child override the sorting it inherits", () => {
    const compiled = compile({ hair: { sortingLayer: "front" }, "hair-back": { sortingLayer: "back" } });

    expect(paintOrder(SvgSerializer.serialize(compiled.artwork))).toEqual(["hair-back", "head", "body", "hair-front"]);
  });

  it("follows the project list order, so reordering sorting layers repaints", () => {
    const reversed = [...SORTING_LAYERS].reverse();
    const compiled = compile({ "hair-back": { sortingLayer: "back" }, "hair-front": { sortingLayer: "front" } }, reversed);

    expect(paintOrder(SvgSerializer.serialize(compiled.artwork))).toEqual(["hair-front", "head", "body", "hair-back"]);
  });

  it("treats an unknown sorting layer as Default", () => {
    const compiled = compile({ "hair-front": { sortingLayer: "gone" }, head: { sortingLayer: "back" } });

    expect(paintOrder(SvgSerializer.serialize(compiled.artwork))).toEqual(["head", "hair-front", "hair-back", "body"]);
  });

  it("keeps definitions ahead of every sorted item", () => {
    const compiled = compile({ base: { sortingLayer: "front" }, head: { sortingLayer: "back" } });
    const svg = SvgSerializer.serialize(compiled.artwork);

    expect(svg.indexOf("<defs>")).toBeLessThan(svg.indexOf("<circle"));
  });

  it("ranks layers by the last paint item they take part in", () => {
    const compiled = compile({ "hair-back": { sortingLayer: "back" }, "hair-front": { sortingLayer: "front" } });
    const rank = (id: string): number => compiled.ranks.get(id) ?? -1;

    expect(rank("hair-back")).toBeLessThan(rank("head"));
    expect(rank("head")).toBeLessThan(rank("hair-front"));
    expect(rank("hair")).toBe(rank("hair-front"));
  });

  it("reports each piece of a split group with its paint rank for picking", () => {
    const compiled = compile({ "hair-back": { sortingLayer: "back" }, "hair-front": { sortingLayer: "front" } });
    const pieces = compiled.parts.get("hair") ?? [];

    expect(pieces.map((piece) => piece.paths)).toEqual([[[1, 0, 1]], [[1, 0, 0]]]);
    expect(pieces[0]?.rank).toBeLessThan(compiled.ranks.get("head") ?? -1);
    expect(pieces[1]?.rank).toBeGreaterThan(compiled.ranks.get("head") ?? Infinity);
  });
});
