import { PersistenceError } from "../Errors/PersistenceError";
import { PersistenceErrorMapper } from "../Errors/PersistenceErrorMapper";
import type { ChatMessageInput } from "../Interfaces/ChatMessageInput";
import type { ChatMessageRecord } from "../Interfaces/ChatMessageRecord";
import type { ChatSessionInput } from "../Interfaces/ChatSessionInput";
import type { ChatSessionRecord } from "../Interfaces/ChatSessionRecord";
import type { ChatToolEventInput } from "../Interfaces/ChatToolEventInput";
import type { ChatToolEventRecord } from "../Interfaces/ChatToolEventRecord";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { ChatRowMapper } from "../Models/ChatRowMapper";
import { SqlRowReader } from "../Models/SqlRowReader";

export class ChatRepository
{
  private readonly context: RepositoryContext;

  constructor(context: RepositoryContext)
  {
    this.context = context;
  }

  private async requireSession(sessionId: string): Promise<void>
  {
    const { port } = this.context;
    const rows = await port.select(`SELECT id FROM chat_sessions WHERE id = ?`, [sessionId]);

    if (rows.length === 0) {
      throw PersistenceError.constraint(`chat session '${sessionId}' does not exist`);
    }
  }

  async createSession(input: ChatSessionInput): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(
        `INSERT INTO chat_sessions (id, title, created_at, updated_at, project_id, pack_id, frame_id, archived_scope)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.id,
          input.title ?? "",
          input.createdAt,
          input.updatedAt,
          input.projectId,
          input.packId,
          input.frameId,
          input.archivedScope ?? null,
        ],
      );
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async getSession(id: string): Promise<ChatSessionRecord | null>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(
        `SELECT id, title, created_at, updated_at, project_id, pack_id, frame_id, archived_scope
           FROM chat_sessions WHERE id = ?`,
        [id],
      );

      return rows.length > 0 ? ChatRowMapper.toSession(rows[0]!) : null;
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async listScopedSessions(projectId: string, packId: string | null, includeArchived?: boolean): Promise<readonly ChatSessionRecord[]>
  {
    const { port } = this.context;

    try {
      const conditions = packId === null ? [`project_id = ?`] : [`project_id = ?`, `pack_id = ?`];

      if (includeArchived !== true) {
        conditions.push(`archived_scope IS NULL`);
      }

      const rows = await port.select(
        `SELECT id, title, created_at, updated_at, project_id, pack_id, frame_id, archived_scope
           FROM chat_sessions WHERE ${conditions.join(" AND ")} ORDER BY updated_at DESC, created_at DESC, id DESC`,
        packId === null ? [projectId] : [projectId, packId],
      );

      return rows.map(ChatRowMapper.toSession);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async setArchivedScope(id: string, archivedScope: string | null, updatedAt: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(`UPDATE chat_sessions SET archived_scope = ?, updated_at = ? WHERE id = ?`, [
        archivedScope,
        updatedAt,
        id,
      ]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async renameSession(id: string, title: string, updatedAt: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(`UPDATE chat_sessions SET title = ?, updated_at = ? WHERE id = ?`, [
        title,
        updatedAt,
        id,
      ]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async commitMessage(sessionId: string, message: ChatMessageInput, sessionUpdatedAt?: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();
    const toolEvents = message.toolEvents ?? [];
    const sessionBump = sessionUpdatedAt ?? new Date().toISOString();

    try {
      await this.requireSession(sessionId);

      await port.runTransaction([
        {
          sql: `INSERT INTO chat_messages (id, session_id, role, content, created_at)
                  VALUES (?, ?, ?, ?, ?)`,
          params: [message.id, sessionId, message.role, message.content, message.createdAt],
        },
        ...toolEvents.map((event) => ({
          sql: `INSERT INTO chat_tool_events (id, message_id, tool_name, args, result, created_at)
                  VALUES (?, ?, ?, ?, ?, ?)`,
          params: [
            event.id,
            message.id,
            event.toolName,
            event.args ?? null,
            event.result ?? null,
            event.createdAt,
          ],
        })),
        {
          sql: "UPDATE chat_sessions SET updated_at = ? WHERE id = ?",
          params: [sessionBump, sessionId],
        },
      ]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async updateMessage(messageId: string, content: string, toolEvents: readonly ChatToolEventInput[], sessionUpdatedAt?: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      const owners = await port.select(`SELECT session_id AS session_id FROM chat_messages WHERE id = ?`, [messageId]);

      if (owners.length === 0) {
        throw PersistenceError.constraint(`chat message '${messageId}' does not exist`);
      }

      const sessionId = SqlRowReader.requiredText(owners[0]!["session_id"], "session_id");

      await port.runTransaction([
        {
          sql: `UPDATE chat_messages SET content = ? WHERE id = ?`,
          params: [content, messageId],
        },
        {
          sql: `DELETE FROM chat_tool_events WHERE message_id = ?`,
          params: [messageId],
        },
        ...toolEvents.map((event) => ({
          sql: `INSERT INTO chat_tool_events (id, message_id, tool_name, args, result, created_at)
                  VALUES (?, ?, ?, ?, ?, ?)`,
          params: [
            event.id,
            messageId,
            event.toolName,
            event.args ?? null,
            event.result ?? null,
            event.createdAt,
          ],
        })),
        {
          sql: `UPDATE chat_sessions SET updated_at = ? WHERE id = ?`,
          params: [sessionUpdatedAt ?? new Date().toISOString(), sessionId],
        },
      ]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async listMessages(sessionId: string): Promise<readonly ChatMessageRecord[]>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(
        `SELECT id, session_id, role, content, created_at
           FROM chat_messages WHERE session_id = ? ORDER BY created_at ASC, id ASC`,
        [sessionId],
      );

      return rows.map(ChatRowMapper.toMessage);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async listToolEvents(messageId: string): Promise<readonly ChatToolEventRecord[]>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(
        `SELECT id, message_id, tool_name, args, result, created_at
           FROM chat_tool_events WHERE message_id = ? ORDER BY created_at ASC, id ASC`,
        [messageId],
      );

      return rows.map(ChatRowMapper.toToolEvent);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async deleteSession(id: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      // Explicit cascade in one transaction: pooled connections do not guarantee PRAGMA foreign_keys = ON, so ON DELETE CASCADE is unreliable.
      await port.runTransaction([
        {
          sql: `DELETE FROM chat_tool_events
                  WHERE message_id IN (SELECT id FROM chat_messages WHERE session_id = ?)`,
          params: [id],
        },
        {
          sql: `DELETE FROM chat_messages WHERE session_id = ?`,
          params: [id],
        },
        {
          sql: `DELETE FROM chat_attachment_sources WHERE session_id = ?`,
          params: [id],
        },
        {
          sql: `DELETE FROM chat_sessions WHERE id = ?`,
          params: [id],
        },
      ]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }
}
