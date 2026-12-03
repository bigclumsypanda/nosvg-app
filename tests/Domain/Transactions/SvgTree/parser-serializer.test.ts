import { describe, expect, it } from "vitest";

import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgParseError } from "@/Domain/Transactions/SvgTree/Models/SvgParseError";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { FIXTURE_ARTWORK } from "@test/TransactionFixtures";

describe("svg-tree — parse/serialize", () => {
  it("round-trips canonical artwork byte-for-byte", () => {
    const tree = SvgTreeParser.parse(FIXTURE_ARTWORK);
    expect(SvgSerializer.serialize(tree)).toBe(FIXTURE_ARTWORK);
  });

  it("preserves text content and comments", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"><!-- a note --><text x="1">a &amp; b</text><circle r="2"/></svg>`;

    const tree = SvgTreeParser.parse(xml);
    expect(SvgSerializer.serialize(tree)).toBe(xml);
  });

  it("decodes and re-encodes entities in attributes", () => {
    const tree = SvgTreeParser.parse('<svg xmlns="http://www.w3.org/2000/svg"><text data-nosvg-id="t" title="&quot;quoted&quot; &amp; &lt;x&gt;">ok</text></svg>');
    const text = tree.root.children.find((child) => child.kind === "element");
    expect(text).toBeDefined();
    expect(SvgNavigation.getAttribute(text as SvgElement, "title")).toBe('"quoted" & <x>');
    const reparse = SvgTreeParser.parse(SvgSerializer.serialize(tree));
    expect(SvgSerializer.serialize(reparse)).toBe(SvgSerializer.serialize(tree));
  });

  it("rejects non-canonical constructs", () => {
    expect(() => SvgTreeParser.parse("<!DOCTYPE svg><svg/>")).toThrow(SvgParseError);
    expect(() => SvgTreeParser.parse("<svg><![CDATA[x]]></svg>")).toThrow(SvgParseError);
    expect(() => SvgTreeParser.parse("<svg><?pi x?></svg>")).toThrow(SvgParseError);
    expect(() => SvgTreeParser.parse("<svg><g></svg>")).toThrow(SvgParseError);
    expect(() => SvgTreeParser.parse("<svg><g></h></svg>")).toThrow(SvgParseError);
    expect(() => SvgTreeParser.parse("no xml here")).toThrow(SvgParseError);
    expect(() => SvgTreeParser.parse('<svg><g x="1></g></svg>')).toThrow(SvgParseError);
  });

  it("fragment parsing wraps multiple nodes in a group", () => {
    const tree = SvgTreeParser.parse(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"><g><rect/><circle/></g></svg>`);

    expect(tree.root.children).toHaveLength(1);
  });

  it("requires the SVG namespace on the root", () => {
    expect(() => SvgTreeParser.parse("<svg><g/></svg>")).toThrow(/namespace/);
    expect(() => SvgTreeParser.parse('<svg xmlns="http://www.w3.org/1999/xhtml"><g/></svg>')).toThrow(/namespace/);
    expect(() => SvgTreeParser.parse('<svg xmlns="http://www.w3.org/2000/svg"><use xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="#s"/></svg>')).not.toThrow();
    expect(() => SvgTreeParser.parse('<svg xmlns="http://www.w3.org/2000/svg"><use foo:href="#s"/></svg>')).toThrow(/prefix/);
  });

  it("rejects deeply nested and oversized documents", () => {
    const deep = `<svg xmlns="http://www.w3.org/2000/svg">${"<g>".repeat(300)}<rect/>${"</g>".repeat(300)}</svg>`;
    expect(() => SvgTreeParser.parse(deep)).toThrow(/nesting limit/);
    expect(() => SvgTreeParser.parse(deep, { maxDepth: 500 })).not.toThrow();
    const many = `<svg xmlns="http://www.w3.org/2000/svg">${"<rect/>".repeat(50)}</svg>`;
    expect(() => SvgTreeParser.parse(many, { maxNodes: 10 })).toThrow(/node limit/);
    expect(() => SvgTreeParser.parse(many, { maxNodes: 10_000 })).not.toThrow();
  });
});
