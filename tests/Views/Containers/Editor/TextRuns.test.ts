import { describe, expect, it } from "vitest";

import { TextFontCatalog } from "@/Domain/Text/Models/TextFontCatalog";
import { TextRunEditor } from "@/Domain/Text/Models/TextRunEditor";
import { TextRunLocator } from "@/Domain/Text/Models/TextRunLocator";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { FixedAdvanceTextMeasurer } from "@test/Fakes/FixedAdvanceTextMeasurer";

const ARTWORK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`
  + `<g data-nosvg-id="base" id="base">`
  + `<g data-nosvg-id="title" id="title">`
  + `<text id="title-line" x="10" y="20" font-family="'PT Serif', serif" font-size="12">Hello</text>`
  + `<text x="10" y="40">Second<tspan> line</tspan></text>`
  + `</g>`
  + `<g data-nosvg-id="shapes" id="shapes"><rect id="box" width="10" height="10"/></g>`
  + `</g></svg>`;

const measurer = new FixedAdvanceTextMeasurer();

function artwork()
{
  return SvgTreeParser.parse(ARTWORK);
}

describe("TextRunLocator", () => {
  it("finds every text element a layer draws, with and without an id", () => {
    const runs = TextRunLocator.within(artwork(), "title");

    expect(runs).toHaveLength(2);
    expect(runs[0]?.id).toBe("title-line");
    expect(runs[0]?.content).toBe("Hello");
    expect(runs[0]?.fontSize).toBe("12");
    expect(runs[1]?.id).toBeUndefined();
  });

  it("gives each text to the nearest layer drawing it, keeping the index an edit addresses it by", () => {
    const tree = SvgTreeParser.parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="base" id="base"><g data-nosvg-id="page" id="page">`
        + `<text id="headline">Headline</text>`
        + `<g data-nosvg-id="quote" id="quote"><text id="quote-line">Quote</text></g>`
        + `<g><text id="caption">Caption</text></g>`
        + `</g></g></svg>`,
    );

    expect(TextRunLocator.ownedBy(tree, "page").map((run) => [run.id, run.index])).toEqual([["headline", 0], ["caption", 2]]);
    expect(TextRunLocator.ownedBy(tree, "quote").map((run) => run.id)).toEqual(["quote-line"]);
  });

  it("reads a run split across tspans as one string", () => {
    expect(TextRunLocator.within(artwork(), "title")[1]?.content).toBe("Second line");
  });

  it("reports no runs for a layer that draws no text", () => {
    expect(TextRunLocator.within(artwork(), "shapes")).toEqual([]);
  });
});

describe("TextFontCatalog", () => {
  it("recognizes a stack it wrote itself", () => {
    expect(TextFontCatalog.idForFamily(TextFontCatalog.familyOf("pt-serif"))).toBe("pt-serif");
  });

  it("recognizes a stack by its first family, however it is quoted", () => {
    expect(TextFontCatalog.idForFamily("'Inter', sans-serif")).toBe("inter");
  });

  it("leaves an unknown family unmatched instead of guessing", () => {
    expect(TextFontCatalog.idForFamily("Papyrus")).toBeUndefined();
  });
});

describe("TextRunEditor", () => {
  it("retypes a run that already has an id with one targeted operation", () => {
    const tree = artwork();
    const run = TextRunLocator.within(tree, "title")[0]!;
    const operations = TextRunEditor.operations({ artwork: tree, layerId: "title", run, edit: { content: "Goodbye" }, measurer });

    expect(operations).toEqual([{ type: "set_text", targetId: "title-line", text: "Goodbye" }]);
  });

  it("writes each changed type setting as its own property operation", () => {
    const tree = artwork();
    const run = TextRunLocator.within(tree, "title")[0]!;

    const operations = TextRunEditor.operations({
      artwork: tree,
      layerId: "title",
      run,
      edit: { fontSize: "12", fontWeight: "700", align: "middle" },
      measurer,
    });

    expect(operations).toHaveLength(3);

    expect(operations).toEqual(expect.arrayContaining([
      { type: "set_property", targetId: "title-line", attribute: "font-weight", value: "700" },
      { type: "set_property", targetId: "title-line", attribute: "text-anchor", value: "middle" },
      { type: "set_property", targetId: "title-line", attribute: "x", value: "25" },
    ]));
  });

  it("stamps an id on an id-less run before editing it, in the same transaction", () => {
    const tree = artwork();
    const run = TextRunLocator.within(tree, "title")[1]!;
    const operations = TextRunEditor.operations({ artwork: tree, layerId: "title", run, edit: { content: "Renamed" }, measurer });

    expect(operations).toHaveLength(2);
    expect(operations[0]?.type).toBe("replace_subtree");
    expect(operations[1]).toEqual({ type: "set_text", targetId: "title-text", text: "Renamed" });
  });

  it("emits nothing when the edit changes nothing", () => {
    const tree = artwork();
    const run = TextRunLocator.within(tree, "title")[1]!;

    expect(TextRunEditor.operations({ artwork: tree, layerId: "title", run, edit: { content: "Second line" }, measurer })).toEqual([]);
  });
});
