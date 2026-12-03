import { describe, expect, it } from "vitest";

import { TextBlockLayout } from "@/Domain/Text/Models/TextBlockLayout";
import { TextRunEditor } from "@/Domain/Text/Models/TextRunEditor";
import { TextRunLocator } from "@/Domain/Text/Models/TextRunLocator";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { FixedAdvanceTextMeasurer } from "@test/Fakes/FixedAdvanceTextMeasurer";
import { SyllableTextMeasurer } from "@test/Fakes/SyllableTextMeasurer";

const measurer = new FixedAdvanceTextMeasurer();

const COLUMN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">`
  + `<g data-nosvg-id="base" id="base">`
  + `<g data-nosvg-id="column" id="column" font-family="'PT Serif', serif">`
  + `<text id="body" x="10" y="20" font-size="10">`
  + `<tspan x="10" dy="0">aaa bbb ccc</tspan>`
  + `<tspan x="10" dy="12">ddd eee fff</tspan>`
  + `<tspan x="10" dy="12">gg</tspan>`
  + `<tspan x="10" dy="12">hhh iii</tspan>`
  + `</text>`
  + `</g></g></svg>`;

function laidOut(xml: string): SvgElement
{
  const element = SvgTreeParser.parseFragment(xml);

  if (element.kind !== "element") {
    throw new Error("expected an element");
  }

  return element;
}

function lines(element: SvgElement): readonly { readonly text: string; readonly attrs: Readonly<Record<string, string>> }[]
{
  return element.children
    .filter((child): child is SvgElement => child.kind === "element")
    .map((tspan) => ({
      text: tspan.children.map((child) => child.kind === "text" ? child.data : "").join(""),
      attrs: Object.fromEntries(tspan.attrs),
    }));
}

describe("TextRunLocator on multi-line text", () => {
  it("shows one line per tspan row, so hand-wrapped text is edited line by line", () => {
    const run = TextRunLocator.within(SvgTreeParser.parse(COLUMN), "column")[0];

    expect(run?.content).toBe("aaa bbb ccc\nddd eee fff\ngg\nhhh iii");
    expect(run?.align).toBe("start");
    expect(run?.width).toBeUndefined();
  });
});

describe("TextRunEditor layout edits", () => {
  it("rewrites edited lines as positioned tspans on the run's baseline grid", () => {
    const tree = SvgTreeParser.parse(COLUMN);
    const run = TextRunLocator.within(tree, "column")[0]!;
    const [operation] = TextRunEditor.operations({ artwork: tree, layerId: "column", run, edit: { content: "one\n\nthree" }, measurer });

    expect(operation?.type).toBe("replace_subtree");
    const written = laidOut(operation?.type === "replace_subtree" ? operation.subtreeXml : "");

    expect(lines(written).map((line) => [line.text, line.attrs["y"]])).toEqual([["one", "20"], ["three", "44"]]);
  });

  it("justifies free text into a box as wide as its longest line, keeping paragraph ends ragged", () => {
    const tree = SvgTreeParser.parse(COLUMN);
    const run = TextRunLocator.within(tree, "column")[0]!;
    const [operation] = TextRunEditor.operations({ artwork: tree, layerId: "column", run, edit: { align: "justify" }, measurer });
    const written = laidOut(operation?.type === "replace_subtree" ? operation.subtreeXml : "");

    expect(SvgNavigation.getAttribute(written, "data-nosvg-text-width")).toBe("55");
    expect(SvgNavigation.getAttribute(written, "data-nosvg-text-align")).toBe("justify");

    const writtenLines = lines(written);
    expect(writtenLines.map((line) => line.text)).toEqual(["aaa bbb ccc", "ddd eee fff", "gg", "hhh iii"]);
    expect(writtenLines[1]?.attrs["data-nosvg-wrapped"]).toBe("true");
    expect(writtenLines[3]?.attrs["data-nosvg-wrapped"]).toBeUndefined();
  });

  it("stretches a wrapped line to the box edge with word-spacing, never textLength", () => {
    const text = laidOut(`<text id="t" x="0" y="10" font-size="10" data-nosvg-text-width="60" data-nosvg-text-align="justify">aa bb cc dd ee</text>`);
    const written = TextBlockLayout.reflow([text], measurer);
    const [first, last] = lines(written!);

    expect(first?.text).toBe("aa bb cc dd");
    expect(first?.attrs["word-spacing"]).toBe("1.67");
    expect(last?.text).toBe("ee");
    expect(last?.attrs["word-spacing"]).toBeUndefined();
    expect(SvgSerializer.toXml(written!)).not.toContain("textLength");
  });

  it("keeps the box's left edge when centering, moving the anchor to the middle", () => {
    const tree = SvgTreeParser.parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="base" id="base"><g data-nosvg-id="l" id="l">`
        + `<text id="t" x="10" y="10" font-size="10" data-nosvg-text-width="100">hello</text></g></g></svg>`,
    );

    const run = TextRunLocator.within(tree, "l")[0]!;
    const [operation] = TextRunEditor.operations({ artwork: tree, layerId: "l", run, edit: { align: "middle" }, measurer });
    const written = laidOut(operation?.type === "replace_subtree" ? operation.subtreeXml : "");

    expect(SvgNavigation.getAttribute(written, "x")).toBe("60");
    expect(SvgNavigation.getAttribute(written, "text-anchor")).toBe("middle");
  });

  it("right-aligns free lines inside their widest line, taking the anchor from the tspans when the text has no x", () => {
    const tree = SvgTreeParser.parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="base" id="base"><g data-nosvg-id="l" id="l">`
        + `<text id="t" font-size="10"><tspan x="10" y="10">aaa bbb ccc</tspan><tspan x="10" y="22">gg</tspan></text></g></g></svg>`,
    );

    const run = TextRunLocator.within(tree, "l")[0]!;
    const [operation] = TextRunEditor.operations({ artwork: tree, layerId: "l", run, edit: { align: "end" }, measurer });
    const written = laidOut(operation?.type === "replace_subtree" ? operation.subtreeXml : "");

    expect(SvgNavigation.getAttribute(written, "text-anchor")).toBe("end");
    expect(lines(written).map((line) => line.attrs["x"])).toEqual(["65", "65"]);
  });

  it("keeps a centered box's center when its width is removed", () => {
    const tree = SvgTreeParser.parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="base" id="base"><g data-nosvg-id="l" id="l">`
        + `<text id="t" x="60" y="10" font-size="10" text-anchor="middle" data-nosvg-text-width="100">hello</text></g></g></svg>`,
    );

    const run = TextRunLocator.within(tree, "l")[0]!;
    const [operation] = TextRunEditor.operations({ artwork: tree, layerId: "l", run, edit: { width: null }, measurer });
    const written = laidOut(operation?.type === "replace_subtree" ? operation.subtreeXml : "");

    expect(SvgNavigation.getAttribute(written, "x")).toBe("60");
    expect(SvgNavigation.getAttribute(written, "data-nosvg-text-width")).toBeUndefined();
  });

  it("edits text where its values actually come from: an inline style, or an anchor inherited from the layer", () => {
    const tree = SvgTreeParser.parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="base" id="base"><g data-nosvg-id="l" id="l" text-anchor="middle">`
        + `<text id="t" x="60" y="10" style="font-size:10px;fill:#111">hello</text></g></g></svg>`,
    );

    const run = TextRunLocator.within(tree, "l")[0]!;
    const operations = TextRunEditor.operations({ artwork: tree, layerId: "l", run, edit: { fontSize: "12", align: "start" }, measurer });

    expect(run.align).toBe("middle");
    expect(run.fontSize).toBe("10px");

    expect(operations).toEqual(expect.arrayContaining([
      { type: "set_property", targetId: "t", attribute: "style", value: "font-size:12;fill:#111" },
      { type: "set_property", targetId: "t", attribute: "text-anchor", value: "start" },
      { type: "set_property", targetId: "t", attribute: "x", value: "47.5" },
    ]));
  });

  it("keeps inline formatting when a box wraps again, and types new letters in the style before them", () => {
    const tree = SvgTreeParser.parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="base" id="base"><g data-nosvg-id="l" id="l">`
        + `<text id="t" x="0" y="10" font-size="10" data-nosvg-text-width="60">aa <tspan id="b" font-weight="700">bb</tspan> cc dd</text></g></g></svg>`,
    );

    const run = TextRunLocator.within(tree, "l")[0]!;
    const [narrowed] = TextRunEditor.operations({ artwork: tree, layerId: "l", run, edit: { width: 30 }, measurer });
    const [typed] = TextRunEditor.operations({ artwork: tree, layerId: "l", run, edit: { content: "aa bbb cc dd" }, measurer });

    expect(narrowed?.type === "replace_subtree" ? narrowed.subtreeXml : "").toContain(`<tspan x="0" y="10">aa <tspan id="b" font-weight="700">bb</tspan></tspan>`);
    expect(typed?.type === "replace_subtree" ? typed.subtreeXml : "").toContain(`<tspan id="b" font-weight="700">bbb</tspan>`);
  });

  it("re-wraps a box when the font grows, scaling the line pitch with it", () => {
    const tree = SvgTreeParser.parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="base" id="base"><g data-nosvg-id="l" id="l">`
        + `<text id="t" x="0" y="10" font-size="10" data-nosvg-text-width="60">aa bb cc dd</text></g></g></svg>`,
    );

    const run = TextRunLocator.within(tree, "l")[0]!;
    const [operation] = TextRunEditor.operations({ artwork: tree, layerId: "l", run, edit: { fontSize: "20" }, measurer });
    const written = laidOut(operation?.type === "replace_subtree" ? operation.subtreeXml : "");

    expect(SvgNavigation.getAttribute(written, "font-size")).toBe("20");
    expect(lines(written).map((line) => [line.text, line.attrs["y"]])).toEqual([["aa bb", "10"], ["cc dd", "35"]]);
  });

  it("reads a box back as paragraphs, so editing never shows the soft wraps", () => {
    const text = laidOut(`<text id="t" x="0" y="10" font-size="10" data-nosvg-text-width="30">aaa bbb ccc\nddd</text>`);
    const written = TextBlockLayout.reflow([text], measurer)!;

    expect(TextRunLocator.inElement(written)[0]?.content).toBe("aaa bbb ccc\nddd");
  });

  it("splits a word that does not fit a justified line at a syllable, and joins it back when edited", () => {
    const hyphenating = new SyllableTextMeasurer({ wonderful: "won|der|ful" });
    const text = laidOut(`<text id="t" x="0" y="10" font-size="10" data-nosvg-text-width="55" data-nosvg-text-align="justify">aa wonderful day</text>`);
    const written = TextBlockLayout.reflow([text], hyphenating)!;
    const [first, second] = lines(written);

    expect(first?.text).toBe("aa wonder-");
    expect(first?.attrs["data-nosvg-hyphen"]).toBe("true");
    expect(second?.text).toBe("ful day");
    expect(TextRunLocator.inElement(written)[0]?.content).toBe("aa wonderful day");
  });

  it("never splits words in a box that is not justified", () => {
    const hyphenating = new SyllableTextMeasurer({ wonderful: "won|der|ful" });
    const text = laidOut(`<text id="t" x="0" y="10" font-size="10" data-nosvg-text-width="55">aa wonderful day</text>`);

    expect(lines(TextBlockLayout.reflow([text], hyphenating)!).map((line) => line.text)).toEqual(["aa", "wonderful", "day"]);
  });
});
