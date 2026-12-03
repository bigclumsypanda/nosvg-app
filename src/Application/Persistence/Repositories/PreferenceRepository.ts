import { PersistenceErrorMapper } from "../Errors/PersistenceErrorMapper";
import type { PreferenceRecord } from "../Interfaces/PreferenceRecord";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { PreferenceRowMapper } from "../Models/PreferenceRowMapper";
import { SqlRowReader } from "../Models/SqlRowReader";

export class PreferenceRepository
{
  private readonly context: RepositoryContext;

  constructor(context: RepositoryContext)
  {
    this.context = context;
  }

  async get(key: string): Promise<string | null>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(`SELECT key, value, updated_at FROM preferences WHERE key = ?`, [key]);

      if (rows.length === 0) {
        return null;
      }

      return SqlRowReader.requiredText(rows[0]!["value"], "value");
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async set(key: string, value: string, at: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(
        `
          INSERT INTO preferences (key, value, updated_at) VALUES (?, ?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
          `,
        [key, value, at],
      );
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async remove(key: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(`DELETE FROM preferences WHERE key = ?`, [key]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async list(): Promise<readonly PreferenceRecord[]>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(`SELECT key, value, updated_at FROM preferences ORDER BY key ASC`);

      return rows.map(PreferenceRowMapper.toRecord);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }
}
