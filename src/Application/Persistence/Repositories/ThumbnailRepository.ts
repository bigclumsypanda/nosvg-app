import { PersistenceErrorMapper } from "../Errors/PersistenceErrorMapper";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import type { ThumbnailRecord } from "../Interfaces/ThumbnailRecord";
import type { ThumbnailUpsertInput } from "../Interfaces/ThumbnailUpsertInput";
import { ThumbnailRowMapper } from "../Models/ThumbnailRowMapper";

export class ThumbnailRepository
{
  private readonly context: RepositoryContext;

  constructor(context: RepositoryContext)
  {
    this.context = context;
  }

  async upsert(input: ThumbnailUpsertInput): Promise<void>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();

    try {
      await port.execute(
        `
          INSERT INTO thumbnails (document_id, cache_key, width, height, stale, updated_at)
          VALUES (?, ?, ?, ?, 0, ?)
          ON CONFLICT(document_id) DO UPDATE SET
            cache_key = excluded.cache_key,
            width = excluded.width,
            height = excluded.height,
            stale = 0,
            updated_at = excluded.updated_at
          `,
        [input.documentId, input.cacheKey, input.width, input.height, input.updatedAt],
      );

      onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async get(documentId: string): Promise<ThumbnailRecord | null>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(
        `SELECT document_id, cache_key, width, height, stale, updated_at
           FROM thumbnails WHERE document_id = ?`,
        [documentId],
      );

      return rows.length > 0 ? ThumbnailRowMapper.toRecord(rows[0]!) : null;
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async invalidate(documentId: string): Promise<void>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();

    try {
      await port.execute(`UPDATE thumbnails SET stale = 1 WHERE document_id = ?`, [documentId]);
      onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async remove(documentId: string): Promise<void>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();

    try {
      await port.execute(`DELETE FROM thumbnails WHERE document_id = ?`, [documentId]);
      onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }
}
