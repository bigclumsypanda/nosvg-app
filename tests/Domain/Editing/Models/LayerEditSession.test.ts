import { describe, expect, it } from "vitest";

import { EditStructure } from "@/Domain/Editing/Models/EditStructure";
import { editSession, keyOfId, layerElement, markupOf } from "@test/EditingFixtures";

const LAYER =
  `<g data-nosvg-id="layer" id="layer"><defs><linearGradient id="sky"><stop offset="0" stop-color="#fff"/></linearGradient></defs><!-- note --><path id="hill" d="M0 10 Q5 0 10 10" fill="url(#sky)" data-custom="kept"/><g id="house" transform="translate(4 2)"><rect id="wall" width="3" height="3"/><text id="sign">Hi<tspan>!</tspan></text></g></g>`;

describe("LayerEditSession", () => {
  it("writes back an untouched layer exactly as it came in", () => {
    const session = editSession(LAYER);

    expect(markupOf(session.output())).toBe(markupOf(layerElement(LAYER)));
    expect(session.isDirty).toBe(false);
  });

  it("records a drag as one undoable step and redoes it", () => {
    const session = editSession(LAYER);
    const wall = keyOfId(session, "wall");

    session.preview(EditStructure.setVisible(session.root, wall, false));
    session.preview(EditStructure.remove(session.root, [wall]));
    session.endPreview(true);

    expect(markupOf(session.output())).not.toContain("wall");
    expect(session.isDirty).toBe(true);

    session.undo();
    expect(markupOf(session.output())).toBe(markupOf(layerElement(LAYER)));

    session.redo();
    expect(markupOf(session.output())).not.toContain("wall");
  });

  it("drops a cancelled drag without a history step", () => {
    const session = editSession(LAYER);

    session.preview(EditStructure.remove(session.root, [keyOfId(session, "hill")]));
    session.endPreview(false);

    expect(session.canUndo).toBe(false);
    expect(markupOf(session.root)).toContain("hill");
  });
});
