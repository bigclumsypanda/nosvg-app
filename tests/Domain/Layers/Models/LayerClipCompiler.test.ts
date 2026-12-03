import { describe, expect, it } from "vitest";

import { LayerClipCompiler } from "@/Domain/Layers/Models/LayerClipCompiler";
import { LayerClipSlots } from "@/Domain/Layers/Models/LayerClipSlots";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

function tv(childAttributes: string, slot = "#tv-screen"): string
{
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><g data-nosvg-id="base" id="base">`
    + `<g data-nosvg-id="tv" id="tv" data-nosvg-clip-children="${slot}">`
    + `<rect id="tv-body" x="0" y="0" width="200" height="150"/>`
    + `<g transform="translate(10 20)"><rect id="tv-screen" x="10" y="10" width="100" height="80"/></g>`
    + `<g data-nosvg-id="photo" id="photo"${childAttributes}><rect id="photo-img" width="400" height="400"/></g>`
    + `</g></g></svg>`;
}

function element(tree: SvgTree, id: string): SvgElement
{
  const found = SvgNavigation.findBySvgId(tree, id);

  if (found === undefined) {
    throw new Error(`missing ${id}`);
  }

  return found.node;
}

describe("LayerClipCompiler", () => {
  it("clips every child layer to a copy of the slot shape, placed where the slot is drawn", () => {
    const compiled = LayerClipCompiler.compile(SvgTreeParser.parse(tv("")));
    const photo = element(compiled, "photo");

    expect(SvgNavigation.getAttribute(photo, "clip-path")).toBe("url(#nosvg-clip-photo)");

    const shape = element(compiled, "nosvg-clip-photo").children[0] as SvgElement;

    expect(SvgNavigation.getAttribute(shape, "id")).toBeUndefined();
    expect(SvgNavigation.getAttribute(shape, "width")).toBe("100");
    expect(SvgNavigation.getAttribute(shape, "transform")).toBe("matrix(1 0 0 1 10 20)");
  });

  it("expresses the clip in a moved child's own space, so the window stays where the slot is", () => {
    const compiled = LayerClipCompiler.compile(SvgTreeParser.parse(tv(` transform="translate(50 0)"`)));
    const shape = element(compiled, "nosvg-clip-photo").children[0] as SvgElement;

    expect(SvgNavigation.getAttribute(shape, "transform")).toBe("matrix(1 0 0 1 -40 20)");
  });

  it("wraps a child that already has its own clip instead of replacing it", () => {
    const compiled = LayerClipCompiler.compile(SvgTreeParser.parse(tv(` clip-path="url(#own)"`)));
    const photo = element(compiled, "photo");

    expect(SvgNavigation.getAttribute(photo, "clip-path")).toBe("url(#own)");
    expect(SvgSerializer.serialize(compiled)).toContain(`<g clip-path="url(#nosvg-clip-photo)"><g data-nosvg-id="photo"`);
  });

  it("leaves artwork alone when the slot does not exist", () => {
    const tree = SvgTreeParser.parse(tv("", "#nowhere"));

    expect(LayerClipCompiler.compile(tree)).toBe(tree);
  });

  it("offers only the layer's own shapes as slots, never a child layer", () => {
    const layer = element(SvgTreeParser.parse(tv("")), "tv");
    const ids = LayerClipSlots.candidatesOf(layer).map((candidate) => SvgNavigation.getAttribute(candidate, "id") ?? candidate.name);

    expect(ids).toEqual(["tv-body", "g", "tv-screen"]);
  });
});
