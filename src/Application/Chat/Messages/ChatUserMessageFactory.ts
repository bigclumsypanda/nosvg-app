import type { AppendUserTurnOptions } from "../Interfaces/AppendUserTurnOptions";
import type { ChatAttachmentRef } from "../Interfaces/ChatAttachmentRef";
import type { ChatUserMessage } from "../Interfaces/ChatUserMessage";
import { ChatAttachmentSanitizer } from "../Persistence/ChatAttachmentSanitizer";
import { ChatClock } from "../Persistence/ChatClock";

export class ChatUserMessageFactory
{
  static create(safeText: string, options: AppendUserTurnOptions): ChatUserMessage
  {
    const attachments = (options.attachments ?? [])
      .map((entry) => ChatAttachmentSanitizer.sanitize(entry))
      .filter((entry): entry is ChatAttachmentRef => entry !== null);

    return { id: crypto.randomUUID(), role: "user", text: safeText, attachments, createdAt: ChatClock.nowIso() };
  }
}
