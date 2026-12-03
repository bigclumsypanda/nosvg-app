import { ATTACHMENT_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/AttachmentMentionConfig";
import { MentionDirectiveCodec } from "@/Application/Chat/Mentions/Models/MentionDirectiveCodec";

import type { AttachmentMentionKind } from "./Types/AttachmentMentionKind";

export class AttachmentMentionText
{
  static kindOf(attachmentType: string): AttachmentMentionKind
  {
    return attachmentType === "image" ? "image" : "document";
  }

  static countSent(messages: readonly { readonly role: string; readonly attachments?: readonly { readonly type: string }[] }[], kind: AttachmentMentionKind): number
  {
    return messages
      .filter((message) => message.role === "user")
      .flatMap((message) => message.attachments ?? [])
      .filter((attachment) => AttachmentMentionText.kindOf(attachment.type) === kind).length;
  }

  static append(text: string, attachment: { readonly id: string; readonly label: string }): string
  {
    const chip = MentionDirectiveCodec.serialize({ type: ATTACHMENT_MENTION_TYPE, label: attachment.label, id: attachment.id });
    const separator = text.length === 0 || /\s$/.test(text) ? "" : " ";

    return `${text}${separator}${chip} `;
  }

  static mentionedIds(text: string): ReadonlySet<string>
  {
    const chips = MentionDirectiveCodec.matchAll(text).filter((match) => match.type === ATTACHMENT_MENTION_TYPE);

    return new Set(chips.map((match) => match.id));
  }

  static remove(text: string, attachmentId: string): string
  {
    let result = text;

    for (const match of [...MentionDirectiveCodec.matchAll(text)].reverse()) {
      if (match.type === ATTACHMENT_MENTION_TYPE && match.id === attachmentId) {
        const end = result[match.start + match.length] === " " ? match.start + match.length + 1 : match.start + match.length;
        result = result.slice(0, match.start) + result.slice(end);
      }
    }

    return result;
  }
}
