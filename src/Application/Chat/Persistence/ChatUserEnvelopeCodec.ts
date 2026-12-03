import type { ChatAttachmentRef } from "../Interfaces/ChatAttachmentRef";
import type { ParsedUserMessage } from "../Interfaces/ParsedUserMessage";
import type { PersistedUserEnvelope } from "../Interfaces/PersistedUserEnvelope";
import { ChatTextBounder } from "../Messages/ChatTextBounder";
import { ChatAttachmentSanitizer } from "./ChatAttachmentSanitizer";

export class ChatUserEnvelopeCodec
{
  static parse(raw: string): ParsedUserMessage
  {
    try {
      const envelope = JSON.parse(raw) as PersistedUserEnvelope;

      if (typeof envelope.text === "string") {
        const attachments = ChatUserEnvelopeCodec.attachments(envelope.attachments);

        return { text: ChatTextBounder.clampText(envelope.text), attachments };
      }
    } catch {
    }

    return { text: ChatTextBounder.clampText(raw), attachments: [] };
  }

  private static attachments(value: unknown): ChatAttachmentRef[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .map((entry) => ChatAttachmentSanitizer.sanitize(entry))
      .filter((entry): entry is ChatAttachmentRef => entry !== null);
  }
}
