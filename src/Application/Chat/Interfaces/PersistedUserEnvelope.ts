import type { ChatAttachmentRef } from "./ChatAttachmentRef";

export interface PersistedUserEnvelope
{
  readonly v: 1;
  readonly text: string;
  readonly attachments: readonly ChatAttachmentRef[];
}
