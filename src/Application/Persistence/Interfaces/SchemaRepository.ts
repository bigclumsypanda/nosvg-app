import type { AppliedMigrationRecord } from "./AppliedMigrationRecord";

export interface SchemaRepository
{
  listAppliedMigrations(): Promise<readonly AppliedMigrationRecord[]>;
  getCurrentVersion(): Promise<number>;
}
