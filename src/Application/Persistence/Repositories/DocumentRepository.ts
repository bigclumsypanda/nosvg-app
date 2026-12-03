import { SearchTextNormalizer } from "@/Shared/Lib/Models/SearchTextNormalizer";

import { DOCUMENT_COLUMNS } from "../Config/DocumentColumns";
import { PersistenceErrorMapper } from "../Errors/PersistenceErrorMapper";
import type { DocumentRecord } from "../Interfaces/DocumentRecord";
import type { DocumentUpsertInput } from "../Interfaces/DocumentUpsertInput";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { DocumentRowMapper } from "../Models/DocumentRowMapper";
import { SqlRowReader } from "../Models/SqlRowReader";
import { IndexedPath } from "../Paths/IndexedPath";

export class DocumentRepository
{
  private readonly context: RepositoryContext;

  constructor(context: RepositoryContext)
  {
    this.context = context;
  }

  private static escapeLike(value: string): string
  {
    return value.replace(/[\\%_]/gu, "\\$&");
  }

  async upsert(input: DocumentUpsertInput): Promise<void>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();
    const createdAt = input.createdAt ?? input.updatedAt;
    const filePath = IndexedPath.normalize(input.filePath);

    try {
      const existing = await port.select(`SELECT document_title FROM documents WHERE id = ?`, [
        input.id,
      ]);

      const title = input.title === undefined ? SqlRowReader.text(existing[0]?.["document_title"]) : input.title;

      await port.execute(
        `
          INSERT INTO documents (
            id, project_id, file_path, file_name, content_fingerprint,
            document_title, search_text, size_bytes, modified_at, is_missing, created_at, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            project_id = excluded.project_id,
            file_path = excluded.file_path,
            file_name = excluded.file_name,
            content_fingerprint = excluded.content_fingerprint,
            document_title = excluded.document_title,
            search_text = excluded.search_text,
            size_bytes = excluded.size_bytes,
            modified_at = excluded.modified_at,
            is_missing = 0,
            updated_at = excluded.updated_at
          `,
        [
          input.id,
          input.projectId ?? null,
          filePath,
          input.fileName,
          input.contentFingerprint ?? null,
          title,
          SearchTextNormalizer.searchableText(input.fileName, title),
          input.sizeBytes ?? null,
          input.modifiedAt ?? null,
          createdAt,
          input.updatedAt,
        ],
      );

      onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async get(id: string): Promise<DocumentRecord | null>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(`SELECT ${DOCUMENT_COLUMNS} FROM documents WHERE id = ?`, [
        id,
      ]);

      return rows.length > 0 ? DocumentRowMapper.toRecord(rows[0]!) : null;
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async findByPath(filePath: string): Promise<DocumentRecord | null>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(`SELECT ${DOCUMENT_COLUMNS} FROM documents WHERE file_path = ?`, [IndexedPath.normalize(filePath)]);

      return rows.length > 0 ? DocumentRowMapper.toRecord(rows[0]!) : null;
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async search(query: string, limit: number): Promise<readonly DocumentRecord[]>
  {
    const { port } = this.context;

    try {
      const normalizedQuery = SearchTextNormalizer.searchableText(query);
      const boundedLimit = Math.max(0, Math.floor(limit));

      if (boundedLimit === 0) {
        return [];
      }

      const rows = await port.select(
        `SELECT ${DOCUMENT_COLUMNS} FROM documents
           WHERE search_text LIKE ? ESCAPE '\\'
           ORDER BY file_name COLLATE NOCASE ASC, id ASC
           LIMIT ?`,
        [`%${DocumentRepository.escapeLike(normalizedQuery)}%`, boundedLimit],
      );

      return rows.map(DocumentRowMapper.toRecord);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async relinkPath(id: string, newFilePath: string, newFileName: string, at: string): Promise<void>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();
    const filePath = IndexedPath.normalize(newFilePath);

    try {
      const current = await port.select(`SELECT document_title FROM documents WHERE id = ?`, [
        id,
      ]);

      const title = SqlRowReader.text(current[0]?.["document_title"]);

      await port.execute(
        `UPDATE documents
           SET file_path = ?, file_name = ?, search_text = ?, updated_at = ?, is_missing = 0
           WHERE id = ?`,
        [filePath, newFileName, SearchTextNormalizer.searchableText(newFileName, title), at, id],
      );

      onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async markMissing(id: string, at: string): Promise<void>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();

    try {
      await port.execute(`UPDATE documents SET is_missing = 1, updated_at = ? WHERE id = ?`, [
        at,
        id,
      ]);

      onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async markPresent(id: string, at: string): Promise<void>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();

    try {
      await port.execute(`UPDATE documents SET is_missing = 0, updated_at = ? WHERE id = ?`, [
        at,
        id,
      ]);

      onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async reconcileMissingPath(filePath: string, at: string): Promise<number>
  {
    const { port, assertWritable, onChanged } = this.context;

    assertWritable();
    const normalizedFilePath = IndexedPath.normalize(filePath);

    try {
      const matched = await port.select(`SELECT COUNT(*) AS count FROM documents WHERE file_path = ? AND is_missing = 0`, [normalizedFilePath]);

      await port.runTransaction([
        {
          sql: "UPDATE documents SET is_missing = 1, updated_at = ? WHERE file_path = ?",
          params: [at, normalizedFilePath],
        },
        {
          sql: `DELETE FROM recents
                  WHERE document_id IN (
                    SELECT id FROM documents WHERE file_path = ?
                  )`,
          params: [normalizedFilePath],
        },
      ]);

      onChanged();

      return SqlRowReader.integer(matched[0]?.["count"]) ?? 0;
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }
}
