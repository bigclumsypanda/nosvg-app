import type { PersistenceState } from "../Interfaces/PersistenceState";

export const UNINITIALIZED_PERSISTENCE_STATE: PersistenceState = {
  kind: "unavailable",
  schemaVersion: 0,
  writable: false,
  detail: "the persistence service has not been initialized; call init() first",
};

export const PERSISTENCE_RECOVERY_NOTE = "Artwork is unaffected: canonical .nosvg files stay on disk. The index is disposable and can be rebuilt by later filesystem discovery.";
