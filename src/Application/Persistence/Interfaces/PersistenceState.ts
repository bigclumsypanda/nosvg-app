import type { PersistenceStateKind } from "../Types/PersistenceStateKind";

export interface PersistenceState
{
  readonly kind: PersistenceStateKind;
  readonly schemaVersion: number;
  readonly writable: boolean;
  readonly detail?: string;
}
