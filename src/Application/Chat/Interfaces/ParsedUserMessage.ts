import type { ChatAttachmentRef } from "./ChatAttachmentRef";

export interface ParsedUserMessage
{
  readonly text: string;
  readonly attachments: ChatAttachmentRef[];
}
