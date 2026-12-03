import { PersistenceError } from "../Errors/PersistenceError";
import { PersistenceErrorMapper } from "../Errors/PersistenceErrorMapper";
import type { RecentDocumentRecord } from "../Interfaces/RecentDocumentRecord";
import type { RecentRecord } from "../Interfaces/RecentRecord";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { RecentRowMapper } from "../Models/RecentRowMapper";

export class RecentRepository
{
  private readonly context: RepositoryContext;

  constructor(context: RepositoryContext)
  {
    this.context = context;
  }

  private async requireDocument(documentId: string): Promise<void>
  {
    const { port } = this.context;
    const rows = await port.select(`SELECT id FROM documents WHERE id = ?`, [documentId]);

    if (rows.length === 0) {
      throw PersistenceError.constraint(`document '${documentId}' does not exist`);
    }
  }

  async recordOpen(documentId: string, at: string): Promise<void>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();

    try {
      await this.requireDocument(documentId);

      await port.execute(
        `
          INSERT INTO recents (document_id, opened_at, edited_at, open_count, pinned)
          VALUES (?, ?, NULL, 1, 0)
          ON CONFLICT(document_id) DO UPDATE SET
            opened_at = excluded.opened_at,
            open_count = recents.open_count + 1
          `,
        [documentId, at],
      );

      onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async recordEdit(documentId: string, at: string): Promise<void>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();

    try {
      await this.requireDocument(documentId);

      await port.execute(
        `
          INSERT INTO recents (document_id, opened_at, edited_at, open_count, pinned)
           VALUES (?, ?, ?, 1, 0)
           ON CONFLICT(document_id) DO UPDATE SET
             edited_at = excluded.edited_at
          `,
        [documentId, at, at],
      );

      onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async list(limit: number): Promise<readonly RecentDocumentRecord[]>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(
        `
           SELECT r.document_id, r.opened_at, r.edited_at, r.open_count, r.pinned,
                  d.file_path, d.file_name, d.document_title, d.project_id,
                  d.is_missing AS document_missing,
                  0 AS project_missing
           FROM recents r
           JOIN documents d ON d.id = r.document_id
           WHERE d.is_missing = 0
           ORDER BY MAX(r.opened_at, COALESCE(r.edited_at, '')) DESC, d.id ASC
           LIMIT ?
          `,
        [Math.max(0, Math.floor(limit))],
      );

      return rows.map(RecentRowMapper.toDocumentRecord);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async listUnavailable(limit: number): Promise<readonly RecentDocumentRecord[]>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(
        `
           SELECT r.document_id, r.opened_at, r.edited_at, r.open_count, r.pinned,
                  d.file_path, d.file_name, d.document_title, d.project_id,
                  d.is_missing AS document_missing,
                  0 AS project_missing
           FROM recents r
           JOIN documents d ON d.id = r.document_id
           WHERE d.is_missing = 1
           ORDER BY MAX(r.opened_at, COALESCE(r.edited_at, '')) DESC, d.id ASC
           LIMIT ?
          `,
        [Math.max(0, Math.floor(limit))],
      );

      return rows.map(RecentRowMapper.toDocumentRecord);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async get(documentId: string): Promise<RecentRecord | null>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(
        `SELECT document_id, opened_at, edited_at, open_count, pinned
           FROM recents WHERE document_id = ?`,
        [documentId],
      );

      return rows.length > 0 ? RecentRowMapper.toRecord(rows[0]!) : null;
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async remove(documentId: string): Promise<void>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();

    try {
      await port.execute(`DELETE FROM recents WHERE document_id = ?`, [documentId]);
      onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async setPinned(documentId: string, pinned: boolean): Promise<void>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();

    try {
      await port.execute(`UPDATE recents SET pinned = ? WHERE document_id = ?`, [
        pinned ? 1 : 0,
        documentId,
      ]);

      onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }
}
