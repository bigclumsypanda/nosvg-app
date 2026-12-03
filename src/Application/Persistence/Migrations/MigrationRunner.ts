import type { DatabasePort } from "@/Application/Ports/Interfaces/DatabasePort";
import type { SqlRow } from "@/Application/Ports/Types/SqlRow";

import { CURRENT_SCHEMA_VERSION, MIGRATIONS, SCHEMA_MIGRATIONS_BOOTSTRAP_SQL } from "../Config/Migrations";
import type { MigrationOutcome } from "../Interfaces/MigrationOutcome";

export class MigrationRunner
{
  static async run(port: DatabasePort): Promise<MigrationOutcome>
  {
    await port.execute(SCHEMA_MIGRATIONS_BOOTSTRAP_SQL);

    const rows = await port.select("SELECT version FROM schema_migrations ORDER BY version ASC");
    const appliedVersions = rows.map(MigrationRunner.parseVersion);
    const maxApplied = appliedVersions.length > 0 ? Math.max(...appliedVersions) : 0;

    if (maxApplied > CURRENT_SCHEMA_VERSION) {
      return {
        status: "future",
        schemaVersion: maxApplied,
        applied: [],
        detail: `database schema version ${maxApplied} is newer than this build supports `
          + `(current ${CURRENT_SCHEMA_VERSION}); refusing to downgrade. The index is `
          + "read-only until the app is upgraded; artwork is unaffected.",
      };
    }

    const expected = MIGRATIONS.map((migration) => migration.version).filter((version) => version <= maxApplied);
    const hasDuplicates = new Set(appliedVersions).size !== appliedVersions.length;

    const lengthsMatch = appliedVersions.length === expected.length;
    const orderMatches = appliedVersions.every((version, index) => version === expected[index]);
    const hasGap = !lengthsMatch || !orderMatches;

    if (hasDuplicates || hasGap) {
      return {
        status: "failed",
        schemaVersion: maxApplied,
        applied: [],
        detail: `schema_migrations is inconsistent (recorded: [${appliedVersions.join(", ")}], `
          + `expected prefix: [${expected.join(", ")}]); refusing to auto-repair. `
          + "The index can be rebuilt from filesystem discovery; artwork is unaffected.",
      };
    }

    const pending = MIGRATIONS.filter((migration) => migration.version > maxApplied);
    const applied: number[] = [];

    for (const migration of pending) {
      await port.runTransaction([
        ...migration.up,
        {
          sql: "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
          params: [migration.version, migration.name, MigrationRunner.nowIso()],
        },
      ]);

      applied.push(migration.version);
    }

    return { status: "ok", schemaVersion: CURRENT_SCHEMA_VERSION, applied };
  }

  private static nowIso(): string
  {
    return new Date().toISOString();
  }

  private static parseVersion(this: void, row: SqlRow): number
  {
    return Number(row["version"]);
  }
}
