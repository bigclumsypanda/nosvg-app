import { describe, expect, it } from "vitest";

import { EditBounds } from "@/Domain/Editing/Models/EditBounds";
import { EditCombine } from "@/Domain/Editing/Models/EditCombine";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { editSession, keyOfId, markupOf } from "@test/EditingFixtures";

const BASE = AffineMatrix.translation({ x: 100, y: 0 });

const LAYER =
  `<g id="layer"><rect id="a" x="0" y="0" width="10" height="10" fill="red"/><g transform="translate(20 0)"><rect id="b" x="0" y="0" width="10" height="10" transform="rotate(90 5 5)" fill="blue"/></g></g>`;

describe("EditCombine", () => {
  it("combines shapes into the bottom one and breaks them apart again without moving anything", () => {
    const session = editSession(LAYER, BASE);
    const a = keyOfId(session, "a");
    const b = keyOfId(session, "b");
    const boundsA = EditBounds.of(session.root, a, BASE);
    const boundsB = EditBounds.of(session.root, b, BASE);

    const combined = EditCombine.combine(session.root, [a, b], BASE);

    expect(combined.key).toBe(a);
    expect(EditTree.locate(combined.root, b)).toBeUndefined();
    expect(markupOf(combined.root)).toMatch(/<path[^>]*id="a"[^>]*fill="red"|<path[^>]*fill="red"[^>]*id="a"/);
    expect(EditBounds.of(combined.root, a, BASE)).toEqual({ x: 100, y: 0, width: 30, height: 10 });

    const split = EditCombine.breakApart(combined.root, [a], { ids: session.ids, nextKey: session.nextKey });
    const [first, second] = split.keys;

    expect(split.keys).toHaveLength(2);
    expect(first).toBe(a);
    expect(EditBounds.of(split.root, first ?? "", BASE)).toEqual(boundsA);
    expect(EditBounds.of(split.root, second ?? "", BASE)).toEqual(boundsB);
  });
});
