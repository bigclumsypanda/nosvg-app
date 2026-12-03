import { describe, expect, it } from "vitest";

import { LayerClipRegions } from "@/Domain/Layers/Models/LayerClipRegions";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

const TREE = SvgTreeParser.parse(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><g data-nosvg-id="base" id="base">`
    + `<g data-nosvg-id="tv" id="tv" data-nosvg-clip-children="#tv-screen" transform="translate(100 50)">`
    + `<rect id="tv-body" width="200" height="150"/><rect id="tv-screen" x="20" y="20" width="160" height="90"/>`
    + `<g data-nosvg-id="photo" id="photo"><rect id="photo-img" x="-50" y="-50" width="400" height="400"/></g>`
    + `</g></g></svg>`,
);

function pathOf(id: string): readonly number[]
{
  return SvgNavigation.findBySvgId(TREE, id)?.path ?? [];
}

describe("LayerClipRegions", () => {
  it("puts a child layer, and everything inside it, behind its parent's window in frame space", () => {
    const [region] = LayerClipRegions.forPath(TREE, pathOf("photo-img"));

    expect(LayerClipRegions.forPath(TREE, pathOf("photo"))).toHaveLength(1);
    expect(region === undefined ? null : LayerClipRegions.bounds(region)).toEqual({ x: 120, y: 70, width: 160, height: 90 });
  });

  it("never clips the window layer's own shapes", () => {
    expect(LayerClipRegions.forPath(TREE, pathOf("tv"))).toEqual([]);
    expect(LayerClipRegions.forPath(TREE, pathOf("tv-body"))).toEqual([]);
  });
});
