import { useCallback, useMemo, useState } from "react";

import { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { ChatAttachmentSourceRepository } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRepository";
import type { ChatRepository } from "@/Application/Persistence/Interfaces/ChatRepository";

import type { ScopedChatSessions } from "./Interfaces/ScopedChatSessions";

export function useScopedChatSessions(chat: ChatRepository, sources: ChatAttachmentSourceRepository | null = null): ScopedChatSessions
{
  const [revision, setRevision] = useState(0);
  const [restoredToken, setRestoredToken] = useState(0);
  const store = useMemo(() => new ScopedChatStore(chat, { onSessionsChanged: () => setRevision((current) => current + 1) }, sources), [chat, sources]);
  const markRestored = useCallback((): void => setRestoredToken((current) => current + 1), []);

  return useMemo(() => ({ store, revision, restoredToken, markRestored }), [markRestored, restoredToken, revision, store]);
}
