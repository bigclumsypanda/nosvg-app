import { type RemoteThreadListAdapter, type RuntimeAdapters, useAui } from "@assistant-ui/react";
import { createAssistantStream } from "assistant-stream";
import { useCallback, useMemo, useRef } from "react";

import { ChatTitleNamer } from "@/Application/Chat/Messages/ChatTitleNamer";
import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { ScopedChatThreadListAdapterOptions } from "@/Views/Models/Chat/AssistantUi/Interfaces/ScopedChatThreadListAdapterOptions";
import { ScopedChatHistoryAdapter } from "@/Views/Models/Chat/AssistantUi/Runtime/ScopedChatHistoryAdapter";

export function useScopedChatThreadListAdapter(options: ScopedChatThreadListAdapterOptions): RemoteThreadListAdapter
{
  const { store, scope, defaultTitlePrefix, packName } = options;
  const prefixRef = useRef(defaultTitlePrefix);
  prefixRef.current = defaultTitlePrefix;
  const packNameRef = useRef(packName);
  packNameRef.current = packName;
  const initializationsRef = useRef(new Map<string, Promise<{ readonly remoteId: string }>>());

  const useAdapters = useCallback(function useScopedChatAdapters(): RuntimeAdapters {
    return useScopedChatThreadAdapters(store, scope);
  }, [scope, store]);

  return useMemo<RemoteThreadListAdapter>(() => ({
    async list()
    {
      const sessions = await store.listSessions(scope);

      return {
        threads: sessions.map((session) => ({
          status: "regular" as const,
          remoteId: session.id,
          title: session.title,
          lastMessageAt: new Date(session.updatedAt),
        })),
      };
    },

    initialize(threadId)
    {
      const active = initializationsRef.current.get(threadId);

      if (active !== undefined) {
        return active;
      }

      const initialization = store.createChat(scope, { defaultTitlePrefix: prefixRef.current }).then((session) => ({ remoteId: session.id }));
      initializationsRef.current.set(threadId, initialization);

      void initialization.catch(() => {
        if (initializationsRef.current.get(threadId) === initialization) {
          initializationsRef.current.delete(threadId);
        }
      });

      return initialization;
    },

    async rename(remoteId, newTitle)
    {
      await store.renameChat(scope, remoteId, newTitle);
    },

    async archive(remoteId)
    {
      await store.archiveChat(scope, remoteId, packNameRef.current);
    },

    async unarchive(remoteId)
    {
      await store.unarchiveChat(scope, remoteId);
    },

    async delete(remoteId)
    {
      await store.deleteChat(scope, remoteId);
    },

    async fetch(remoteId)
    {
      const session = await store.getSession(scope, remoteId);

      if (session === null) {
        throw new Error(`chat '${remoteId}' does not exist in this scope`);
      }

      return {
        status: "regular" as const,
        remoteId,
        title: session.title,
        lastMessageAt: new Date(session.updatedAt),
      };
    },

    generateTitle(_remoteId, messages)
    {
      const firstUser = messages.find((message) => message.role === "user");
      const text = firstUser === undefined ? "" : firstUser.content.filter((part) => part.type === "text").map((part) => part.text).join("");
      const title = ChatTitleNamer.defaultTitle(text, 1, prefixRef.current);

      return Promise.resolve(createAssistantStream((controller) => {
        controller.appendText(title);
      }));
    },

    unstable_useAdapters: useAdapters,
  }), [scope, store, useAdapters]);
}

function useScopedChatThreadAdapters(store: ScopedChatStore, scope: ScopedChatThreadListAdapterOptions["scope"]): RuntimeAdapters
{
  const aui = useAui();

  const history = useMemo(() =>
    ScopedChatHistoryAdapter.create({
      store,
      scope,
      threadRef: {
        getThreadId: () => {
          const item = aui.threadListItem.getState();

          if (item.remoteId !== undefined) {
            return item.remoteId;
          }

          // remoteId is undefined for the initial thread; never fall back to the main thread: it re-persists the previous transcript.
          return aui.threads.getState().threadItems.find((entry) => entry.id === item.id)?.remoteId;
        },
        ensureThreadId: async () => (await aui.threadListItem.initialize()).remoteId,
      },
    }), [aui, scope, store]);

  return useMemo(() => ({ history }), [history]);
}
