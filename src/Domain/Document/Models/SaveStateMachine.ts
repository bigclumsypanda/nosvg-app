import type { SaveState } from "../Interfaces/SaveState";

export class SaveStateMachine
{
  static create(persistedRevision: number): SaveState
  {
    return {
      status: "clean",
      persistedRevision,
      savingRevision: null,
      lastError: null,
    };
  }

  static markEdited(state: SaveState, currentRevision: number): SaveState
  {
    if (state.status === "saving") {
      return state;
    }

    const status = currentRevision > state.persistedRevision ? "dirty" : "clean";

    return { ...state, status, lastError: null };
  }

  // Overlapping saves are rejected: two in flight could persist inconsistent revisions.
  static beginSave(state: SaveState, capturedRevision: number): SaveState
  {
    if (state.status === "saving") {
      throw new Error("a save is already in progress for this document");
    }

    return {
      ...state,
      status: "saving",
      savingRevision: capturedRevision,
      lastError: null,
    };
  }

  static completeSave(state: SaveState, currentRevision: number): SaveState
  {
    const persisted = state.savingRevision ?? state.persistedRevision;

    return {
      status: currentRevision === persisted ? "clean" : "dirty",
      persistedRevision: persisted,
      savingRevision: null,
      lastError: null,
    };
  }

  static failSave(state: SaveState, message: string): SaveState
  {
    return {
      ...state,
      status: "save_failed",
      savingRevision: null,
      lastError: message,
    };
  }
}
