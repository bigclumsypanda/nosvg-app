import type { SqlRow } from "@/Application/Ports/Types/SqlRow";

import type { AppliedMigrationRecord } from "../Interfaces/AppliedMigrationRecord";
import { SqlRowReader } from "./SqlRowReader";

export class SchemaRowMapper
{
  static toAppliedMigration(this: void, row: SqlRow): AppliedMigrationRecord
  {
    return {
      version: SqlRowReader.integer(row["version"]) ?? 0,
      name: SqlRowReader.requiredText(row["name"], "name"),
      appliedAt: SqlRowReader.requiredText(row["applied_at"], "applied_at"),
    };
  }
}
