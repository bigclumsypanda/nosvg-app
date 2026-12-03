import { ExportedMessageRepository, type ExportedMessageRepositoryItem, type ThreadHistoryAdapter } from "@assistant-ui/react";

import type { ScopedChatSession } from "@/Application/Chat/Interfaces/ScopedChatSession";
import type { ScopedChatHistoryAdapterOptions } from "../Interfaces/ScopedChatHistoryAdapterOptions";
import { DocumentChatTranscriptMapper } from "./DocumentChatTranscriptMapper";

export class ScopedChatHistoryAdapter
{
  static create(options: ScopedChatHistoryAdapterOptions): ThreadHistoryAdapter
  {
    return {
      async load(): Promise<ExportedMessageRepository>
      {
        const chatId = options.threadRef.getThreadId();

        if (chatId === undefined) {
          return { headId: null, messages: [] };
        }

        const messages = await options.store.listMessages(chatId);

        return ExportedMessageRepository.fromArray(messages.map((message) => DocumentChatTranscriptMapper.toThreadMessage(message)));
      },

      async append(item: ExportedMessageRepositoryItem): Promise<void>
      {
        const chatId = await options.threadRef.ensureThreadId();
        const session = await options.store.getSession(options.scope, chatId);

        if (session === null) {
          return;
        }

        await ScopedChatHistoryAdapter.persist(options, session, item);
      },
    };
  }

  private static async persist(options: ScopedChatHistoryAdapterOptions, session: ScopedChatSession, item: ExportedMessageRepositoryItem): Promise<void>
  {
    if (item.message.role === "user") {
      await options.store.appendUserMessage(session, DocumentChatTranscriptMapper.toPersistedUser(item.message));

      return;
    }

    if (item.message.role === "assistant") {
      await options.store.appendAssistantMessage(
        session,
        DocumentChatTranscriptMapper.toPersistedAssistant(item.message, {
          documentId: session.scope.packId,
          chatId: session.id,
          profileId: session.profileId,
          modelId: session.modelId,
        }),
      );
    }
  }
}
