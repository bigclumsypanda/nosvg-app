import type { ChatAttachmentRef } from "./ChatAttachmentRef";
import type { ReferenceImageRejection } from "./ReferenceImageRejection";

export interface PrepareFilesResult
{
  readonly attachments: readonly ChatAttachmentRef[];
  readonly rejected: readonly ReferenceImageRejection[];
}
