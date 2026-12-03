import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";

export interface ChatAttachmentEntry
{
  readonly ref: ChatAttachmentRef;
  readonly current: boolean;
}
