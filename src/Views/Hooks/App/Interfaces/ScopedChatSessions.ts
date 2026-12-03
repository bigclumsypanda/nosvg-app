import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";

export interface ScopedChatSessions
{
  readonly store: ScopedChatStore;
  readonly revision: number;
  readonly restoredToken: number;
  readonly markRestored: () => void;
}
