import type { MigrationStatus } from "../Types/MigrationStatus";

export interface MigrationOutcome
{
  readonly status: MigrationStatus;
  readonly schemaVersion: number;
  readonly applied: readonly number[];
  readonly detail?: string;
}
