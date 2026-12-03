import { describe, expect, it } from "vitest";

import { SubtreeIdReconciler } from "@/Domain/Transactions/Operations/Models/SubtreeIdReconciler";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { FIXTURE_ARTWORK } from "@test/TransactionFixtures";

function replacementFor(targetId: string, xml: string): string
{
  const tree = SvgTreeParser.parse(FIXTURE_ARTWORK);
  const oldNode = SvgNavigation.resolveTarget(tree, targetId)?.node;

  return SvgSerializer.toXml(SubtreeIdReconciler.reconcile(tree, SvgTreeParser.parseFragment(xml) as SvgElement, oldNode));
}

describe("SubtreeIdReconciler", () => {
  it("remaps a child that reuses a managed id living elsewhere in the document", () => {
    const xml = replacementFor("door", '<g data-nosvg-id="door" id="door"><rect data-nosvg-id="windows" id="windows" width="1" height="1"/></g>');

    expect(xml).toContain('data-nosvg-id="windows-2"');
    expect(xml).toContain('id="windows-2"');
    expect(xml).toContain('data-nosvg-id="door"');
  });

  it("keeps ids the replaced subtree already owned, so their layers keep identity", () => {
    const xml = replacementFor("door", '<g data-nosvg-id="door" id="door"><rect data-nosvg-id="door-panel" id="door-panel" width="2" height="2"/></g>');

    expect(xml).toContain('data-nosvg-id="door-panel"');
    expect(xml).not.toContain("door-panel-2");
  });

  it("remaps a colliding plain id and rewrites its references without touching look-alike ids", () => {
    const xml = replacementFor(
      "door",
      '<g data-nosvg-id="door" id="door"><defs><linearGradient id="windowsX"/><linearGradient id="wall-body"/></defs><rect width="1" height="1" fill="url(#wall-body)"/><rect width="1" height="1" fill="url(#windowsX)"/></g>',
    );

    expect(xml).toContain('id="wall-body-2"');
    expect(xml).toContain('fill="url(#wall-body-2)"');
    expect(xml).toContain('fill="url(#windowsX)"');
  });
});
