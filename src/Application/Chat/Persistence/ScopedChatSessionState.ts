import type { ChatRepository } from "@/Application/Persistence/Interfaces/ChatRepository";
import type { ChatScope } from "../Interfaces/ChatScope";
import type { ScopedChatSession } from "../Interfaces/ScopedChatSession";
import { ChatScopeKey } from "../Messages/ChatScopeKey";
import { ScopedChatSessionCodec } from "./ScopedChatSessionCodec";

export class ScopedChatSessionState
{
  private readonly chat: ChatRepository;
  private readonly sessionsByScope = new Map<string, ScopedChatSession[]>();
  private readonly loadedScopes = new Set<string>();
  private readonly loadingByScope = new Map<string, Promise<void>>();
  private readonly writesByScope = new Map<string, Promise<void>>();

  constructor(chat: ChatRepository)
  {
    this.chat = chat;
  }

  async list(scope: ChatScope): Promise<readonly ScopedChatSession[]>
  {
    ChatScopeKey.assertValid(scope);
    const key = ScopedChatSessionState.key(scope);

    if (!this.loadedScopes.has(key)) {
      let loading = this.loadingByScope.get(key);

      if (loading === undefined) {
        loading = this.load(scope, key);
        this.loadingByScope.set(key, loading);
      }

      try {
        await loading;
      } finally {
        if (this.loadingByScope.get(key) === loading) {
          this.loadingByScope.delete(key);
        }
      }
    }

    return [...this.current(scope)];
  }

  current(scope: ChatScope): readonly ScopedChatSession[]
  {
    return this.sessionsByScope.get(ScopedChatSessionState.key(scope)) ?? [];
  }

  replace(scope: ChatScope, sessions: readonly ScopedChatSession[]): void
  {
    this.sessionsByScope.set(ScopedChatSessionState.key(scope), [...sessions]);
  }

  clear(): void
  {
    this.sessionsByScope.clear();
    this.loadedScopes.clear();
    this.loadingByScope.clear();
  }

  clearProject(projectId: string): void
  {
    this.sessionsByScope.delete(projectId);
    this.loadedScopes.delete(projectId);
  }

  async runWrite<T>(scope: ChatScope, operation: () => Promise<T>): Promise<T>
  {
    ChatScopeKey.assertValid(scope);
    const key = ScopedChatSessionState.key(scope);
    const previous = this.writesByScope.get(key) ?? Promise.resolve();
    let release = (): void => undefined;

    const lock = new Promise<void>((resolve) => {
      release = resolve;
    });

    const queued = previous.then(() => lock);
    this.writesByScope.set(key, queued);
    await previous;

    try {
      return await operation();
    } finally {
      release();

      if (this.writesByScope.get(key) === queued) {
        this.writesByScope.delete(key);
      }
    }
  }

  private async load(scope: ChatScope, key: string): Promise<void>
  {
    const records = await this.chat.listScopedSessions(scope.projectId, null);
    const sessions: ScopedChatSession[] = [];

    for (const record of records) {
      const session = ScopedChatSessionCodec.decode(record);

      if (session !== null && session.scope.projectId === scope.projectId) {
        sessions.push(session);
      }
    }

    sessions.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id));
    this.sessionsByScope.set(key, sessions);
    this.loadedScopes.add(key);
  }

  private static key(scope: ChatScope): string
  {
    return scope.projectId;
  }
}
