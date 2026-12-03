import { PersistenceErrorMapper } from "../Errors/PersistenceErrorMapper";
import type { ChatAttachmentSourceRecord } from "../Interfaces/ChatAttachmentSourceRecord";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { ChatAttachmentSourceRowMapper } from "../Models/ChatAttachmentSourceRowMapper";

export class ChatAttachmentSourceRepository
{
  private readonly context: RepositoryContext;

  constructor(context: RepositoryContext)
  {
    this.context = context;
  }

  async save(sessionId: string, source: ChatAttachmentSourceRecord, createdAt: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(
        `INSERT OR REPLACE INTO chat_attachment_sources (session_id, attachment_id, kind, media_type, width, height, data, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [sessionId, source.attachmentId, source.kind, source.mediaType, source.width, source.height, source.data, createdAt],
      );
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async get(sessionId: string, attachmentId: string): Promise<ChatAttachmentSourceRecord | null>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(
        `SELECT attachment_id, kind, media_type, width, height, data
           FROM chat_attachment_sources WHERE session_id = ? AND attachment_id = ?`,
        [sessionId, attachmentId],
      );

      const row = rows[0];

      return row === undefined ? null : ChatAttachmentSourceRowMapper.toRecord(row);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async copy(fromSessionId: string, toSessionId: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(
        `INSERT OR REPLACE INTO chat_attachment_sources (session_id, attachment_id, kind, media_type, width, height, data, created_at)
           SELECT ?, attachment_id, kind, media_type, width, height, data, created_at
             FROM chat_attachment_sources WHERE session_id = ?`,
        [toSessionId, fromSessionId],
      );
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async deleteForSession(sessionId: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(`DELETE FROM chat_attachment_sources WHERE session_id = ?`, [sessionId]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }
}
