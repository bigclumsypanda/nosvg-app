import { describe, expect, it } from "vitest";

import { TextBoxReflowPlanner } from "@/Domain/Text/Models/TextBoxReflowPlanner";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { FixedAdvanceTextMeasurer } from "@test/Fakes/FixedAdvanceTextMeasurer";
import { fixtureManifest } from "@test/TransactionFixtures";

const measurer = new FixedAdvanceTextMeasurer();

const ARTWORK = SvgTreeParser.parse(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><g data-nosvg-id="base" id="base">`
    + `<g data-nosvg-id="story" id="story" font-size="10">`
    + `<text id="body" x="0" y="10" data-nosvg-text-width="60"><tspan x="0" y="10">aa bb cc dd</tspan></text>`
    + `<rect id="plate" width="10" height="10"/>`
    + `<text id="caption" x="100" y="80">hello</text>`
    + `</g></g></svg>`,
);

function plan(operations: readonly DocumentOperation[]): readonly DocumentOperation[]
{
  return TextBoxReflowPlanner.followUps({ artwork: ARTWORK, manifest: { ...fixtureManifest(), layers: { base: { name: "Base" }, story: { name: "Story" } } } }, operations, measurer);
}

function laidXml(operations: readonly DocumentOperation[]): string
{
  const [followUp] = operations;

  return followUp?.type === "replace_subtree" && followUp.targetId === "body" ? followUp.subtreeXml : "";
}

describe("TextBoxReflowPlanner", () => {
  it("re-wraps a box when an inherited font size changes on its layer", () => {
    const xml = laidXml(plan([{ type: "set_property", targetId: "story", attribute: "font-size", value: "20" }]));

    expect(xml).toContain(`<tspan x="0" y="10">aa bb</tspan>`);
    expect(xml).toContain(`<tspan x="0" y="35" data-nosvg-wrapped="true">cc dd</tspan>`);
  });

  it("wraps text that set_text wrote into a box", () => {
    const xml = laidXml(plan([{ type: "set_text", targetId: "body", text: "aaaa bbbb cccc" }]));

    expect(xml).toContain(`>aaaa bbbb</tspan>`);
    expect(xml).toContain(`>cccc</tspan>`);
  });

  it("leaves boxes alone when nothing they are laid out from changed", () => {
    expect(plan([{ type: "set_property", targetId: "plate", attribute: "fill", value: "#f00" }])).toEqual([]);
    expect(plan([{ type: "set_property", targetId: "body", attribute: "fill", value: "#f00" }])).toEqual([]);
  });

  it("keeps text in place when a parameter or the agent changes only its anchor", () => {
    const [free] = plan([{ type: "set_property", targetId: "caption", attribute: "text-anchor", value: "end" }]);
    const box = laidXml(plan([{ type: "set_property", targetId: "body", attribute: "text-anchor", value: "middle" }]));

    expect(free?.type === "replace_subtree" ? free.subtreeXml : "").toContain(`x="125"`);
    expect(box).toContain(`<tspan x="30" y="10">aa bb cc dd</tspan>`);
  });

  it("does not realign text whose x the same transaction moved", () => {
    expect(plan([
      { type: "set_property", targetId: "caption", attribute: "text-anchor", value: "middle" },
      { type: "set_property", targetId: "caption", attribute: "x", value: "140" },
    ])).toEqual([]);
  });

  it("does not lay out again a box the transaction already rewrote", () => {
    expect(plan([{ type: "replace_subtree", targetId: "body", subtreeXml: `<text id="body" x="0" y="10" font-size="30" data-nosvg-text-width="60">x</text>` }])).toEqual([]);
  });
});
