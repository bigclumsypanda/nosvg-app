import { describe, expect, it } from "vitest";

import { EditBounds } from "@/Domain/Editing/Models/EditBounds";
import { EditClipboard } from "@/Domain/Editing/Models/EditClipboard";
import { EditGrouping } from "@/Domain/Editing/Models/EditGrouping";
import { EditPaint } from "@/Domain/Editing/Models/EditPaint";
import { EditRearrange } from "@/Domain/Editing/Models/EditRearrange";
import { EditStructure } from "@/Domain/Editing/Models/EditStructure";
import { EditTransforms } from "@/Domain/Editing/Models/EditTransforms";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { editSession, keyOfId, layerElement, markupOf } from "@test/EditingFixtures";

const BASE = AffineMatrix.translation({ x: 100, y: 0 });

const LAYER =
  `<g id="layer" transform="scale(2)"><rect id="a" x="0" y="0" width="10" height="10" fill="red"/><g id="box" transform="translate(20 0)" fill="blue" opacity="0.5"><rect id="b" width="5" height="5"/><circle id="c" cx="10" cy="10" r="2" fill="green" opacity="0.5"/><clipPath id="cut"><rect width="1" height="1"/></clipPath><rect id="d" width="1" height="1" clip-path="url(#cut)"/></g></g>`;

describe("EditStructure", () => {
  it("duplicates above the original with fresh ids, keys and self references", () => {
    const session = editSession(LAYER, BASE);
    const box = keyOfId(session, "box");

    const { root, keys } = EditStructure.duplicate(session.root, [box], { ids: session.ids, nextKey: session.nextKey });
    const markup = markupOf(root);

    expect(keys).toHaveLength(1);
    expect(keys[0]).not.toBe(box);
    expect(markup).toContain('id="box-2"');
    expect(markup).toContain('id="cut-2"');
    expect(markup).toContain('clip-path="url(#cut-2)"');
    expect(markup.indexOf('id="box"')).toBeLessThan(markup.indexOf('id="box-2"'));
  });

  it("moves an object into another group without moving it on the canvas", () => {
    const session = editSession(LAYER, BASE);
    const a = keyOfId(session, "a");
    const before = EditBounds.of(session.root, a, BASE);

    const moved = EditStructure.moveInto(session.root, a, { parentKey: keyOfId(session, "box"), index: 0, base: BASE });

    expect(EditBounds.of(moved, a, BASE)).toEqual(before);
    expect(EditTree.locate(moved, a)?.path).toHaveLength(2);
  });

  it("raises and lowers among object siblings only", () => {
    const session = editSession(LAYER, BASE);
    const b = keyOfId(session, "b");

    const raised = EditStructure.reorder(session.root, [b], "top");
    const markup = markupOf(raised);

    expect(markup.indexOf('id="d"')).toBeLessThan(markup.indexOf('id="b"'));
    expect(markupOf(EditStructure.reorder(raised, [b], "bottom"))).toBe(markupOf(session.root));
  });
});

describe("EditGrouping", () => {
  it("ungroups by handing the group's transform, paint and opacity to its children", () => {
    const session = editSession(
      `<g id="layer"><g id="box" transform="translate(20 0)" fill="blue" opacity="0.5"><rect id="b" width="5" height="5"/><circle id="c" cx="10" cy="10" r="2" fill="green" opacity="0.5"/></g></g>`,
      BASE,
    );

    const b = keyOfId(session, "b");
    const before = EditBounds.of(session.root, b, BASE);

    const result = EditGrouping.ungroup(session.root, keyOfId(session, "box"));
    const rect = EditTree.locate(result?.root ?? session.root, b)?.node;
    const circle = EditTree.locate(result?.root ?? session.root, keyOfId(session, "c"))?.node;

    expect(result?.keys).toHaveLength(2);
    expect(EditBounds.of(result?.root ?? session.root, b, BASE)).toEqual(before);
    expect(rect === undefined ? undefined : EditPaint.read(rect, "fill")).toBe("blue");
    expect(circle === undefined ? undefined : EditPaint.read(circle, "fill")).toBe("green");
    expect(circle === undefined ? undefined : EditPaint.read(circle, "opacity")).toBe("0.25");
  });

  it("keeps a clipped or filtered group intact", () => {
    const session = editSession(`<g id="layer"><g id="fx" filter="url(#blur)"><rect width="1" height="1"/></g></g>`);

    expect(EditGrouping.ungroup(session.root, keyOfId(session, "fx"))).toBeNull();
  });

  it("groups objects from different groups in place", () => {
    const session = editSession(LAYER, BASE);
    const keys = [keyOfId(session, "a"), keyOfId(session, "c")];
    const before = keys.map((key) => EditBounds.of(session.root, key, BASE));

    const { root, key } = EditGrouping.group(session.root, keys, { ids: session.ids, nextKey: session.nextKey, base: BASE });

    expect(key).not.toBeNull();
    expect(keys.map((entry) => EditBounds.of(root, entry, BASE))).toEqual(before);
    expect(EditTree.locate(root, keys[0] ?? "")?.path.slice(0, -1)).toEqual(EditTree.locate(root, key ?? "")?.path);
  });
});

describe("EditTransforms", () => {
  it("moves nested objects by a frame-space delta through every parent transform", () => {
    const session = editSession(LAYER, BASE);
    const c = keyOfId(session, "c");
    const before = EditBounds.of(session.root, c, BASE);

    const moved = EditTransforms.apply(session.root, [c], { delta: AffineMatrix.translation({ x: 7, y: -3 }), base: BASE });
    const after = EditBounds.of(moved, c, BASE);

    expect(after?.x).toBeCloseTo((before?.x ?? 0) + 7);
    expect(after?.y).toBeCloseTo((before?.y ?? 0) - 3);
    expect(markupOf(moved)).toContain('transform="translate(3.5 -1.5)"');
  });

  it("flips the selection in place", () => {
    const session = editSession(LAYER, BASE);
    const a = keyOfId(session, "a");

    const flipped = EditTransforms.flip(session.root, [a], { axis: "horizontal", base: BASE });

    expect(EditBounds.of(flipped, a, BASE)).toEqual(EditBounds.of(session.root, a, BASE));
    expect(markupOf(flipped)).toContain("matrix(-1");
  });
});

describe("EditPaint", () => {
  it("writes into style where a class rule could otherwise win", () => {
    const classed = layerElement(`<rect class="agent-fill" fill="red"/>`);

    expect(markupOf(EditPaint.write(classed, "fill", "#00ff00"))).toBe('<rect class="agent-fill" style="fill:#00ff00"/>');
    expect(markupOf(EditPaint.write(layerElement(`<rect fill="red"/>`), "fill", "blue"))).toBe('<rect fill="blue"/>');
  });
});

describe("EditRearrange", () => {
  it("drops an object above, below or into another one without moving it on the canvas", () => {
    const session = editSession(LAYER, BASE);
    const a = keyOfId(session, "a");
    const before = EditBounds.of(session.root, a, BASE);

    const above = EditRearrange.drop(session.root, a, { targetKey: keyOfId(session, "c"), placement: "above", base: BASE });
    const inside = EditRearrange.drop(session.root, a, { targetKey: keyOfId(session, "box"), placement: "inside", base: BASE });
    const below = EditRearrange.drop(above, a, { targetKey: keyOfId(session, "b"), placement: "below", base: BASE });

    expect(markupOf(above).indexOf('id="c"')).toBeLessThan(markupOf(above).indexOf('id="a"'));
    expect(markupOf(above).indexOf('id="a"')).toBeLessThan(markupOf(above).indexOf('id="cut"'));
    expect(EditTree.locate(inside, a)?.path.slice(0, -1)).toEqual(EditTree.locate(inside, keyOfId(session, "box"))?.path);
    expect(markupOf(below).indexOf('id="a"')).toBeLessThan(markupOf(below).indexOf('id="b"'));
    expect([above, inside, below].map((root) => EditBounds.of(root, a, BASE))).toEqual([before, before, before]);
  });
});

describe("EditClipboard", () => {
  it("pastes copies in place with fresh ids, even into another layer with its own transform", () => {
    const source = editSession(LAYER, BASE);
    const c = keyOfId(source, "c");
    const copied = EditClipboard.copy(source.root, [c], BASE);
    const target = editSession(`<g id="layer" transform="translate(-40 7) rotate(30)"><rect id="c" width="1" height="1"/></g>`, AffineMatrix.IDENTITY);

    const pasted = EditClipboard.paste(target.root, copied, { base: AffineMatrix.IDENTITY, ids: target.ids, nextKey: target.nextKey });
    const bounds = EditBounds.of(pasted.root, pasted.keys[0] ?? "", AffineMatrix.IDENTITY);
    const original = EditBounds.of(source.root, c, BASE);

    expect(markupOf(pasted.root)).toContain('id="c-2"');
    expect(bounds?.x).toBeCloseTo(original?.x ?? 0);
    expect(bounds?.y).toBeCloseTo(original?.y ?? 0);
    expect(bounds?.width).toBeCloseTo(original?.width ?? 0);
  });
});
