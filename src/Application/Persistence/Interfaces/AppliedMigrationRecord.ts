export interface AppliedMigrationRecord
{
  readonly version: number;
  readonly name: string;
  readonly appliedAt: string;
}
