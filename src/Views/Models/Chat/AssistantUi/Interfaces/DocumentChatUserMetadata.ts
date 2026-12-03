import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";

export interface DocumentChatUserMetadata
{
  readonly attachments: readonly ChatAttachmentRef[];
}
