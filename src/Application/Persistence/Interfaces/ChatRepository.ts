import type { ChatMessageInput } from "./ChatMessageInput";
import type { ChatMessageRecord } from "./ChatMessageRecord";
import type { ChatSessionInput } from "./ChatSessionInput";
import type { ChatSessionRecord } from "./ChatSessionRecord";
import type { ChatToolEventInput } from "./ChatToolEventInput";
import type { ChatToolEventRecord } from "./ChatToolEventRecord";

export interface ChatRepository
{
  createSession(input: ChatSessionInput): Promise<void>;
  getSession(id: string): Promise<ChatSessionRecord | null>;
  renameSession(id: string, title: string, updatedAt: string): Promise<void>;
  listScopedSessions(projectId: string, packId: string | null, includeArchived?: boolean): Promise<readonly ChatSessionRecord[]>;
  setArchivedScope(id: string, archivedScope: string | null, updatedAt: string): Promise<void>;
  commitMessage(sessionId: string, message: ChatMessageInput, sessionUpdatedAt?: string): Promise<void>;
  updateMessage(messageId: string, content: string, toolEvents: readonly ChatToolEventInput[], sessionUpdatedAt?: string): Promise<void>;
  listMessages(sessionId: string): Promise<readonly ChatMessageRecord[]>;
  listToolEvents(messageId: string): Promise<readonly ChatToolEventRecord[]>;
  deleteSession(id: string): Promise<void>;
}
