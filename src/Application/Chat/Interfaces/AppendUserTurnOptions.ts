import type { ChatAttachmentRef } from "./ChatAttachmentRef";

export interface AppendUserTurnOptions
{
  readonly attachments?: readonly ChatAttachmentRef[];
}
