import type { SqlRow } from "@/Application/Ports/Types/SqlRow";

import type { ChatMessageRecord } from "../Interfaces/ChatMessageRecord";
import type { ChatSessionRecord } from "../Interfaces/ChatSessionRecord";
import type { ChatToolEventRecord } from "../Interfaces/ChatToolEventRecord";
import type { ChatRole } from "../Types/ChatRole";
import { SqlRowReader } from "./SqlRowReader";

export class ChatRowMapper
{
  static toSession(this: void, row: SqlRow): ChatSessionRecord
  {
    return {
      id: SqlRowReader.requiredText(row["id"], "id"),
      title: SqlRowReader.requiredText(row["title"], "title"),
      createdAt: SqlRowReader.requiredText(row["created_at"], "created_at"),
      updatedAt: SqlRowReader.requiredText(row["updated_at"], "updated_at"),
      projectId: SqlRowReader.text(row["project_id"]),
      packId: SqlRowReader.text(row["pack_id"]),
      frameId: SqlRowReader.text(row["frame_id"]),
      archivedScope: SqlRowReader.text(row["archived_scope"]),
    };
  }

  static toMessage(this: void, row: SqlRow): ChatMessageRecord
  {
    return {
      id: SqlRowReader.requiredText(row["id"], "id"),
      sessionId: SqlRowReader.requiredText(row["session_id"], "session_id"),
      role: SqlRowReader.requiredText(row["role"], "role") as ChatRole,
      content: SqlRowReader.requiredText(row["content"], "content"),
      createdAt: SqlRowReader.requiredText(row["created_at"], "created_at"),
    };
  }

  static toToolEvent(this: void, row: SqlRow): ChatToolEventRecord
  {
    return {
      id: SqlRowReader.requiredText(row["id"], "id"),
      messageId: SqlRowReader.requiredText(row["message_id"], "message_id"),
      toolName: SqlRowReader.requiredText(row["tool_name"], "tool_name"),
      args: SqlRowReader.text(row["args"]),
      result: SqlRowReader.text(row["result"]),
      createdAt: SqlRowReader.requiredText(row["created_at"], "created_at"),
    };
  }
}
