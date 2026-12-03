import { PersistenceErrorMapper } from "../Errors/PersistenceErrorMapper";
import type { AgentLibraryRecord } from "../Interfaces/AgentLibraryRecord";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { SqlRowReader } from "../Models/SqlRowReader";
import type { AgentLibraryEntryKind } from "../Types/AgentLibraryEntryKind";

export class AgentLibraryRepository
{
  private readonly context: RepositoryContext;

  constructor(context: RepositoryContext)
  {
    this.context = context;
  }

  async list(kind: AgentLibraryEntryKind): Promise<readonly AgentLibraryRecord[]>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(`SELECT kind, id, value, updated_at FROM agent_library WHERE kind = ? ORDER BY id ASC`, [kind]);

      return rows.map((row) => ({
        kind,
        id: SqlRowReader.requiredText(row["id"], "id"),
        value: SqlRowReader.requiredText(row["value"], "value"),
        updatedAt: SqlRowReader.requiredText(row["updated_at"], "updated_at"),
      }));
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async put(record: AgentLibraryRecord): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(
        `
          INSERT INTO agent_library (kind, id, value, updated_at) VALUES (?, ?, ?, ?)
          ON CONFLICT(kind, id) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
          `,
        [record.kind, record.id, record.value, record.updatedAt],
      );
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async remove(kind: AgentLibraryEntryKind, id: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(`DELETE FROM agent_library WHERE kind = ? AND id = ?`, [kind, id]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }
}
