import type { ChatRepository } from "@/Application/Persistence/Interfaces/ChatRepository";
import type { ArchivePackInput } from "../Interfaces/ArchivePackInput";
import type { ChatScope } from "../Interfaces/ChatScope";
import type { ChatSelectionUpdate } from "../Interfaces/ChatSelectionUpdate";
import type { ChatStoreEvents } from "../Interfaces/ChatStoreEvents";
import type { CreateChatOptions } from "../Interfaces/CreateChatOptions";
import type { ScopedChatSession } from "../Interfaces/ScopedChatSession";
import { ChatScopeKey } from "../Messages/ChatScopeKey";
import { ChatTitleNamer } from "../Messages/ChatTitleNamer";
import { ChatClock } from "./ChatClock";
import { ScopedChatArchiver } from "./ScopedChatArchiver";
import { ScopedChatSessionCodec } from "./ScopedChatSessionCodec";
import { ScopedChatSessionState } from "./ScopedChatSessionState";

export class ScopedChatSessionRegistry
{
  private readonly chat: ChatRepository;
  private readonly events: ChatStoreEvents;
  private readonly state: ScopedChatSessionState;

  constructor(chat: ChatRepository, events: ChatStoreEvents)
  {
    this.chat = chat;
    this.events = events;
    this.state = new ScopedChatSessionState(chat);
  }

  async listSessions(scope: ChatScope): Promise<readonly ScopedChatSession[]>
  {
    return this.state.list(scope);
  }

  async listArchived(projectId: string): Promise<readonly ScopedChatSession[]>
  {
    const records = await this.chat.listScopedSessions(projectId, null, true);
    const sessions: ScopedChatSession[] = [];

    for (const record of records) {
      const session = ScopedChatSessionCodec.decode(record);

      if (session === null || session.archivedScope === null) {
        continue;
      }

      sessions.push(session);
    }

    sessions.sort((left, right) => (left.updatedAt < right.updatedAt ? 1 : -1));

    return sessions;
  }

  async getSession(scope: ChatScope, chatId: string): Promise<ScopedChatSession | null>
  {
    const sessions = await this.listSessions(scope);

    return sessions.find((session) => session.id === chatId) ?? null;
  }

  async createChat(scope: ChatScope, options: CreateChatOptions = {}): Promise<ScopedChatSession>
  {
    ChatScopeKey.assertValid(scope);

    return this.state.runWrite(scope, async () => {
      const existing = await this.listSessions(scope);
      const timestamp = ChatClock.nowIso();
      const titlePrefix = options.defaultTitlePrefix ?? "Chat";

      const session: ScopedChatSession = {
        id: crypto.randomUUID(),
        scope: { ...scope },
        title: ChatTitleNamer.defaultTitle(null, existing.length + 1, titlePrefix),
        renamed: false,
        profileId: options.profileId ?? null,
        modelId: options.modelId ?? null,
        reasoningEffort: options.reasoningEffort ?? null,
        archivedScope: null,
        referencesPinned: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      await this.createSessionRow(session);
      this.state.replace(scope, [session, ...this.state.current(scope)]);
      this.events.onSessionsChanged?.(session.scope.packId);

      return session;
    });
  }

  async renameChat(scope: ChatScope, chatId: string, title: string): Promise<ScopedChatSession | null>
  {
    const trimmed = title.trim().slice(0, 120);

    if (trimmed.length === 0) {
      return null;
    }

    return this.state.runWrite(scope, async () => {
      const current = await this.getSession(scope, chatId);

      if (current === null) {
        return null;
      }

      return this.persistSession({ ...current, title: trimmed, renamed: true, updatedAt: ChatClock.nowIso() });
    });
  }

  async setChatModel(scope: ChatScope, chatId: string, profileId: string | null, modelId: string | null): Promise<ScopedChatSession | null>
  {
    return this.state.runWrite(scope, async () => {
      const current = await this.getSession(scope, chatId);

      if (current === null) {
        return null;
      }

      return this.persistSession({ ...current, profileId, modelId, updatedAt: ChatClock.nowIso() });
    });
  }

  async setChatSelection(scope: ChatScope, chatId: string, update: ChatSelectionUpdate): Promise<ScopedChatSession | null>
  {
    return this.state.runWrite(scope, async () => {
      const current = await this.getSession(scope, chatId);

      if (current === null) {
        return null;
      }

      return this.persistSession({
        ...current,
        profileId: update.profileId,
        modelId: update.modelId,
        reasoningEffort: update.reasoningEffort,
        updatedAt: ChatClock.nowIso(),
      });
    });
  }

  async setChatReasoningEffort(scope: ChatScope, chatId: string, reasoningEffort: ScopedChatSession["reasoningEffort"]): Promise<ScopedChatSession | null>
  {
    return this.state.runWrite(scope, async () => {
      const current = await this.getSession(scope, chatId);

      if (current === null) {
        return null;
      }

      return this.persistSession({ ...current, reasoningEffort, updatedAt: ChatClock.nowIso() });
    });
  }

  async setReferencesPinned(scope: ChatScope, chatId: string, referencesPinned: boolean): Promise<ScopedChatSession | null>
  {
    return this.state.runWrite(scope, async () => {
      const current = await this.getSession(scope, chatId);

      if (current === null) {
        return null;
      }

      return this.persistSession({ ...current, referencesPinned });
    });
  }

  async deleteChat(scope: ChatScope, chatId: string): Promise<boolean>
  {
    return this.state.runWrite(scope, async () => {
      const sessions = await this.listSessions(scope);

      if (!sessions.some((session) => session.id === chatId)) {
        return false;
      }

      await this.chat.deleteSession(chatId);
      this.state.replace(scope, sessions.filter((session) => session.id !== chatId));
      this.events.onSessionsChanged?.(scope.packId);

      return true;
    });
  }

  async archivePackChats(input: ArchivePackInput): Promise<number>
  {
    const count = await ScopedChatArchiver.archivePackChats(this.chat, input);

    if (count > 0) {
      this.state.clearProject(input.projectId);
      this.events.onSessionsChanged?.(input.packId);
    }

    return count;
  }

  async archiveChat(scope: ChatScope, chatId: string, packName: string): Promise<boolean>
  {
    const session = await this.getSession(scope, chatId);

    if (session === null) {
      return false;
    }

    const archived = await ScopedChatArchiver.archiveChat(this.chat, { chatId, packName });

    if (archived) {
      this.state.clearProject(scope.projectId);
      this.events.onSessionsChanged?.(scope.packId);
    }

    return archived;
  }

  async unarchiveChat(scope: ChatScope, chatId: string): Promise<boolean>
  {
    const restored = await ScopedChatArchiver.unarchiveChat(this.chat, chatId);

    if (restored) {
      this.state.clearProject(scope.projectId);
      this.events.onSessionsChanged?.(scope.packId);
    }

    return restored;
  }

  async applyDefaultTitle(session: ScopedChatSession, firstRequest: string, timestamp: string): Promise<void>
  {
    await this.state.runWrite(session.scope, async () => {
      const sessions = this.state.current(session.scope);
      const current = sessions.find((entry) => entry.id === session.id) ?? session;
      const nextTitle = ChatTitleNamer.nextTitle(current, firstRequest);
      const updated: ScopedChatSession = { ...current, ...(nextTitle === null ? {} : { title: nextTitle }), updatedAt: timestamp };

      if (nextTitle !== null) {
        await this.chat.renameSession(session.id, ScopedChatSessionCodec.encodeMetadata(updated), timestamp);
      }

      this.state.replace(session.scope, [updated, ...sessions.filter((entry) => entry.id !== session.id)]);
      this.events.onSessionsChanged?.(session.scope.packId);
    });
  }

  async recordActivity(scope: ChatScope, chatId: string, timestamp: string): Promise<void>
  {
    await this.state.runWrite(scope, async () => {
      const sessions = [...await this.listSessions(scope)];
      const current = sessions.find((entry) => entry.id === chatId);

      if (current === undefined) {
        return;
      }

      const updated: ScopedChatSession = { ...current, updatedAt: timestamp };
      this.state.replace(scope, [updated, ...sessions.filter((entry) => entry.id !== chatId)]);
      this.events.onSessionsChanged?.(scope.packId);
    });
  }

  clearCachedSessions(): void
  {
    this.state.clear();
  }

  private async createSessionRow(session: ScopedChatSession): Promise<void>
  {
    await this.chat.createSession({
      id: session.id,
      title: ScopedChatSessionCodec.encodeMetadata(session),
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      projectId: session.scope.projectId,
      packId: session.scope.packId,
      frameId: null,
    });
  }

  private async persistSession(session: ScopedChatSession): Promise<ScopedChatSession>
  {
    await this.chat.renameSession(session.id, ScopedChatSessionCodec.encodeMetadata(session), session.updatedAt);
    this.state.replace(session.scope, [session, ...this.state.current(session.scope).filter((entry) => entry.id !== session.id)]);
    this.events.onSessionsChanged?.(session.scope.packId);

    return session;
  }
}
