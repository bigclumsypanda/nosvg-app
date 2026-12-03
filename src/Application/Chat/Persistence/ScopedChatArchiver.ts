import type { ChatRepository } from "@/Application/Persistence/Interfaces/ChatRepository";

import type { ArchiveChatInput } from "../Interfaces/ArchiveChatInput";
import type { ArchivePackInput } from "../Interfaces/ArchivePackInput";
import type { ArchivedChatScope } from "../Interfaces/ScopedChatSession";
import { ChatClock } from "./ChatClock";
import { ScopedChatSessionCodec } from "./ScopedChatSessionCodec";

export class ScopedChatArchiver
{
  static async archivePackChats(chat: ChatRepository, input: ArchivePackInput): Promise<number>
  {
    const records = await chat.listScopedSessions(input.projectId, input.packId);
    let count = 0;

    for (const record of records) {
      const session = ScopedChatSessionCodec.decode(record);

      if (session === null || session.archivedScope !== null) {
        continue;
      }

      await ScopedChatArchiver.writeArchivedScope(chat, record.id, input.packName);
      count += 1;
    }

    return count;
  }

  static async archiveChat(chat: ChatRepository, input: ArchiveChatInput): Promise<boolean>
  {
    const record = await chat.getSession(input.chatId);

    if (record === null) {
      return false;
    }

    const session = ScopedChatSessionCodec.decode(record);

    if (session === null || session.archivedScope !== null) {
      return false;
    }

    await ScopedChatArchiver.writeArchivedScope(chat, record.id, input.packName);

    return true;
  }

  static async unarchiveChat(chat: ChatRepository, chatId: string): Promise<boolean>
  {
    const record = await chat.getSession(chatId);

    if (record === null) {
      return false;
    }

    const session = ScopedChatSessionCodec.decode(record);

    if (session === null || session.archivedScope === null) {
      return false;
    }

    await chat.setArchivedScope(record.id, null, ChatClock.nowIso());

    return true;
  }

  private static async writeArchivedScope(chat: ChatRepository, chatId: string, packName: string): Promise<void>
  {
    const archived: ArchivedChatScope = { packName, frameName: null, archivedAt: ChatClock.nowIso() };

    await chat.setArchivedScope(chatId, ScopedChatSessionCodec.encodeArchived(archived), archived.archivedAt);
  }
}
