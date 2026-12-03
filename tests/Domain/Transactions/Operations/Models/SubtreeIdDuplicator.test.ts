import { describe, expect, it } from "vitest";

import { SubtreeIdDuplicator } from "@/Domain/Transactions/Operations/Models/SubtreeIdDuplicator";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

const TARGET = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g data-nosvg-id="base" id="base"><rect id="paint" width="1" height="1"/><g data-nosvg-id="logo" id="logo"/></g></svg>';

function fragment(xml: string): SvgElement
{
  return SvgTreeParser.parseFragment(xml) as SvgElement;
}

describe("SubtreeIdDuplicator.adopt", () => {
  it("renames only colliding ids and rewrites their internal references", () => {
    const tree = SvgTreeParser.parse(TARGET);
    const source = fragment('<g data-nosvg-id="logo" id="logo"><defs><linearGradient id="paint"/></defs><rect id="fresh" fill="url(#paint)"/></g>');

    const adopted = SubtreeIdDuplicator.adopt(tree, source);
    const xml = SvgSerializer.toXml(adopted.node);

    expect(adopted.renames).toEqual(new Map([["logo", "logo-2"], ["paint", "paint-2"]]));
    expect(xml).toContain('data-nosvg-id="logo-2"');
    expect(xml).toContain('id="paint-2"');
    expect(xml).toContain('fill="url(#paint-2)"');
    expect(xml).toContain('id="fresh"');
  });

  it("skips suffixes the adopted subtree already uses", () => {
    const tree = SvgTreeParser.parse(TARGET);
    const source = fragment('<g id="paint"><rect id="paint-2"/></g>');

    const adopted = SubtreeIdDuplicator.adopt(tree, source);

    expect(adopted.renames.get("paint")).toBe("paint-3");
    expect(adopted.renames.has("paint-2")).toBe(false);
  });
});
