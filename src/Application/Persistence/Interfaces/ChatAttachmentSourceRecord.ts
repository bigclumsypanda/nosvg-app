import type { ChatAttachmentSourceKind } from "../Types/ChatAttachmentSourceKind";

export interface ChatAttachmentSourceRecord
{
  readonly attachmentId: string;
  readonly kind: ChatAttachmentSourceKind;
  readonly mediaType: string;
  readonly width: number;
  readonly height: number;
  readonly data: string;
}
