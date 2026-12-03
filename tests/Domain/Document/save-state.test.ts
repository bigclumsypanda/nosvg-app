import { describe, expect, it } from "vitest";

import { SaveStateMachine } from "@/Domain/Document/Models/SaveStateMachine";

describe("save-state machine — dirty/saving/saved transitions", () => {
  it("starts clean at the persisted revision and becomes dirty on edits", () => {
    let state = SaveStateMachine.create(3);
    expect(state).toMatchObject({ status: "clean", persistedRevision: 3 });

    state = SaveStateMachine.markEdited(state, 4);
    expect(state.status).toBe("dirty");

    state = SaveStateMachine.markEdited(state, 5);
    expect(state.status).toBe("dirty");

    state = SaveStateMachine.beginSave(state, 5);
    state = SaveStateMachine.completeSave(state, 5);
    expect(state).toMatchObject({ status: "clean", persistedRevision: 5 });
  });

  it("edits during an in-flight save leave the document dirty", () => {
    let state = SaveStateMachine.create(1);
    state = SaveStateMachine.markEdited(state, 2);
    state = SaveStateMachine.beginSave(state, 2);
    expect(state).toMatchObject({ status: "saving", savingRevision: 2 });

    state = SaveStateMachine.markEdited(state, 3);
    expect(state.status).toBe("saving");

    state = SaveStateMachine.completeSave(state, 3);

    expect(state).toMatchObject({
      status: "dirty",
      persistedRevision: 2,
      savingRevision: null,
    });
  });

  it("a failed save never marks a revision persisted", () => {
    let state = SaveStateMachine.create(4);
    state = SaveStateMachine.markEdited(state, 5);
    state = SaveStateMachine.beginSave(state, 5);

    state = SaveStateMachine.failSave(state, "permission denied");

    expect(state).toMatchObject({
      status: "save_failed",
      persistedRevision: 4,
      savingRevision: null,
      lastError: "permission denied",
    });
  });

  it("editing again after a failed save clears the error and stays dirty", () => {
    let state = SaveStateMachine.create(4);
    state = SaveStateMachine.beginSave(state, 5);
    state = SaveStateMachine.failSave(state, "disk full");
    state = SaveStateMachine.markEdited(state, 5);
    expect(state).toMatchObject({ status: "dirty", lastError: null });
  });

  it("beginSave rejects overlapping saves", () => {
    const state = SaveStateMachine.beginSave(SaveStateMachine.create(1), 1);
    expect(() => SaveStateMachine.beginSave(state, 2)).toThrow("already in progress");
  });

  it("completeSave keeps clean when the document was not edited", () => {
    const state = SaveStateMachine.beginSave(SaveStateMachine.create(2), 2);
    expect(SaveStateMachine.completeSave(state, 2)).toMatchObject({ status: "clean", persistedRevision: 2 });
  });
});
