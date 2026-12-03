import type { ChatMessageInput } from "@/Application/Persistence/Interfaces/ChatMessageInput";
import type { ChatMessageRecord } from "@/Application/Persistence/Interfaces/ChatMessageRecord";
import type { ChatRepository } from "@/Application/Persistence/Interfaces/ChatRepository";
import type { ChatSessionInput } from "@/Application/Persistence/Interfaces/ChatSessionInput";
import type { ChatSessionRecord } from "@/Application/Persistence/Interfaces/ChatSessionRecord";
import type { ChatToolEventInput } from "@/Application/Persistence/Interfaces/ChatToolEventInput";
import type { ChatToolEventRecord } from "@/Application/Persistence/Interfaces/ChatToolEventRecord";

export class InMemoryChatRepository implements ChatRepository
{
  private readonly sessions = new Map<string, ChatSessionRecord>();
  private readonly messages = new Map<string, ChatMessageRecord & { sessionId: string }>();
  private readonly toolEvents = new Map<string, ChatToolEventRecord[]>();

  createSession(input: ChatSessionInput): Promise<void>
  {
    this.sessions.set(input.id, {
      id: input.id,
      title: input.title ?? "",
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
      projectId: input.projectId,
      packId: input.packId,
      frameId: input.frameId,
      archivedScope: input.archivedScope ?? null,
    });

    return Promise.resolve();
  }

  getSession(id: string): Promise<ChatSessionRecord | null>
  {
    return Promise.resolve(this.sessions.get(id) ?? null);
  }

  renameSession(id: string, title: string, updatedAt: string): Promise<void>
  {
    const current = this.sessions.get(id);

    if (current === undefined) {
      throw new Error("no such session");
    }

    this.sessions.set(id, { ...current, title, updatedAt });

    return Promise.resolve();
  }

  listScopedSessions(projectId: string, packId: string | null, includeArchived?: boolean): Promise<readonly ChatSessionRecord[]>
  {
    const filtered = [...this.sessions.values()].filter((session) => {
      if (session.projectId !== projectId || (packId !== null && session.packId !== packId)) {
        return false;
      }

      if (includeArchived !== true && session.archivedScope != null) {
        return false;
      }

      return true;
    });

    return Promise.resolve(filtered.sort((left, right) => {
      const updated = right.updatedAt.localeCompare(left.updatedAt);

      if (updated !== 0) {
        return updated;
      }

      const created = right.createdAt.localeCompare(left.createdAt);

      return created !== 0 ? created : right.id.localeCompare(left.id);
    }));
  }

  setArchivedScope(id: string, archivedScope: string | null, updatedAt: string): Promise<void>
  {
    const current = this.sessions.get(id);

    if (current === undefined) {
      throw new Error("no such session");
    }

    this.sessions.set(id, { ...current, archivedScope, updatedAt });

    return Promise.resolve();
  }

  commitMessage(sessionId: string, message: ChatMessageInput, sessionUpdatedAt?: string): Promise<void>
  {
    if (!this.sessions.has(sessionId)) {
      throw new Error("no such session");
    }

    this.messages.set(message.id, {
      id: message.id,
      sessionId,
      role: message.role,
      content: message.content,
      createdAt: message.createdAt,
    });

    this.toolEvents.set(
      message.id,
      (message.toolEvents ?? []).map((event: ChatToolEventInput) => ({
        id: event.id,
        messageId: message.id,
        toolName: event.toolName,
        args: event.args ?? null,
        result: event.result ?? null,
        createdAt: event.createdAt,
      })),
    );

    const session = this.sessions.get(sessionId);

    if (session !== undefined) {
      this.sessions.set(sessionId, { ...session, updatedAt: sessionUpdatedAt ?? new Date().toISOString() });
    }

    return Promise.resolve();
  }

  updateMessage(messageId: string, content: string, events: readonly ChatToolEventInput[], sessionUpdatedAt?: string): Promise<void>
  {
    const current = this.messages.get(messageId);

    if (current === undefined) {
      throw new Error("no such message");
    }

    this.messages.set(messageId, { ...current, content });

    this.toolEvents.set(
      messageId,
      events.map((event) => ({
        id: event.id,
        messageId,
        toolName: event.toolName,
        args: event.args ?? null,
        result: event.result ?? null,
        createdAt: event.createdAt,
      })),
    );

    const session = this.sessions.get(current.sessionId);

    if (session !== undefined) {
      this.sessions.set(current.sessionId, { ...session, updatedAt: sessionUpdatedAt ?? new Date().toISOString() });
    }

    return Promise.resolve();
  }

  listMessages(sessionId: string): Promise<readonly ChatMessageRecord[]>
  {
    return Promise.resolve(
      [...this.messages.values()]
        .filter((message) => message.sessionId === sessionId)
        .sort((left, right) => (left.createdAt < right.createdAt ? -1 : 1)),
    );
  }

  listToolEvents(messageId: string): Promise<readonly ChatToolEventRecord[]>
  {
    return Promise.resolve([...(this.toolEvents.get(messageId) ?? [])]);
  }

  deleteSession(id: string): Promise<void>
  {
    for (const [messageId, message] of [...this.messages]) {
      if (message.sessionId === id) {
        this.messages.delete(messageId);
        this.toolEvents.delete(messageId);
      }
    }

    this.sessions.delete(id);

    return Promise.resolve();
  }
}
