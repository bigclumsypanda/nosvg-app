import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";

export class AttachmentPreview
{
  static urlFor(attachment: ChatAttachmentRef): string | null
  {
    return attachment.thumbnailDataUrl ?? attachment.modelDataUrl;
  }
}
