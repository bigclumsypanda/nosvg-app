import { describe, expect, it } from "vitest";

import { EditBooleans } from "@/Domain/Editing/Models/EditBooleans";
import { EditBounds } from "@/Domain/Editing/Models/EditBounds";
import { EditEraser } from "@/Domain/Editing/Models/EditEraser";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { editSession, keyOfId, markupOf } from "@test/EditingFixtures";

const BASE = AffineMatrix.IDENTITY;
const TWO_SQUARES = `<g id="layer"><rect id="low" width="10" height="10" fill="red"/><rect id="high" x="5" y="0" width="10" height="10" transform="translate(0 5)" fill="blue"/></g>`;

describe("EditBooleans", () => {
  it.each(
    [
      ["union", { x: 0, y: 0, width: 15, height: 15 }],
      ["intersection", { x: 5, y: 5, width: 5, height: 5 }],
      ["difference", { x: 0, y: 0, width: 10, height: 10 }],
    ] as const,
  )("%s replaces the bottom shape and removes the rest", (kind, bounds) => {
    const session = editSession(TWO_SQUARES);
    const low = keyOfId(session, "low");

    const result = EditBooleans.apply(session.root, [low, keyOfId(session, "high")], { kind, base: BASE, ids: session.ids, nextKey: session.nextKey });
    const markup = markupOf(result.root);

    expect(result.keys).toEqual([low]);
    expect(markup).not.toContain("high");
    expect(markup).toContain('<path d="M');
    expect(markup).toContain('fill="red"');
    expect(EditBounds.of(result.root, low, BASE)).toEqual(bounds);
  });

  it("splits the bottom shape into pieces on division", () => {
    const session = editSession(TWO_SQUARES);

    const result = EditBooleans.apply(session.root, [keyOfId(session, "low"), keyOfId(session, "high")], { kind: "division", base: BASE, ids: session.ids, nextKey: session.nextKey });

    expect(result.keys).toHaveLength(2);
    expect(markupOf(result.root)).toContain('id="low-2"');
  });
});

describe("EditEraser", () => {
  it("cuts a filled shape apart and splits an unfilled stroke", () => {
    const session = editSession(`<g id="layer"><rect id="block" width="30" height="10" fill="#000"/><path id="line" d="M0 20 L30 20" fill="none" stroke="#000" stroke-width="2"/></g>`);
    const trail = [{ x: 15, y: -5 }, { x: 15, y: 25 }];

    const cut = EditEraser.cut(session.root, [keyOfId(session, "block"), keyOfId(session, "line")], { trail, radius: 3, base: BASE });
    const block = EditTree.locate(cut, keyOfId(session, "block"))?.node;
    const line = EditTree.locate(cut, keyOfId(session, "line"))?.node;

    expect(block?.name).toBe("path");
    expect(block?.attrs.find(([name]) => name === "d")?.[1].match(/M/g)).toHaveLength(2);
    expect(line?.attrs.find(([name]) => name === "d")?.[1].match(/M/g)).toHaveLength(2);
  });

  it("leaves a shape the eraser missed untouched", () => {
    const session = editSession(`<g id="layer"><rect id="block" width="30" height="10" fill="#000"/></g>`);

    expect(EditEraser.cut(session.root, [keyOfId(session, "block")], { trail: [{ x: 100, y: 100 }], radius: 2, base: BASE })).toBe(session.root);
  });
});
