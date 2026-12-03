import type { SaveStatus } from "../Types/SaveStatus";

export interface SaveState
{
  readonly status: SaveStatus;
  readonly persistedRevision: number;
  readonly savingRevision: number | null;
  readonly lastError: string | null;
}
