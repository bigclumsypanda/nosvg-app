import { PersistenceErrorMapper } from "../Errors/PersistenceErrorMapper";
import type { AppliedMigrationRecord } from "../Interfaces/AppliedMigrationRecord";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { SchemaRowMapper } from "../Models/SchemaRowMapper";
import { SqlRowReader } from "../Models/SqlRowReader";

export class SchemaRepository
{
  private readonly context: RepositoryContext;

  constructor(context: RepositoryContext)
  {
    this.context = context;
  }

  async listAppliedMigrations(): Promise<readonly AppliedMigrationRecord[]>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(`SELECT version, name, applied_at FROM schema_migrations ORDER BY version ASC`);

      return rows.map(SchemaRowMapper.toAppliedMigration);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async getCurrentVersion(): Promise<number>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(`SELECT MAX(version) AS version FROM schema_migrations`);

      return SqlRowReader.integer(rows[0]?.["version"]) ?? 0;
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }
}
