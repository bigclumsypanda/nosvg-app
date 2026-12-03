import type { ChatAttachmentRef } from "./ChatAttachmentRef";

export interface ChatUserMessage
{
  readonly id: string;
  readonly role: "user";
  readonly text: string;
  readonly attachments: readonly ChatAttachmentRef[];
  readonly createdAt: string;
}
