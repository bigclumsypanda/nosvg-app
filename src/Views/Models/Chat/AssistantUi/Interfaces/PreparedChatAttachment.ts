import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";

export interface PreparedChatAttachment
{
  readonly attachment: ChatAttachmentRef;
  readonly source: ChatAttachmentSourceRecord | null;
}
