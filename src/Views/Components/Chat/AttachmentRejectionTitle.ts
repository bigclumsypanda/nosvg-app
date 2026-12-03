import type { TFunction } from "i18next";

import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ReferenceImageIssueCode } from "@/Application/Chat/Types/ReferenceImageIssueCode";
import { ATTACHMENT_REJECTION_REASON_KEYS } from "@/Views/Models/Chat/Config/AttachmentReasonKeys";

export class AttachmentRejectionTitle
{
  static for(t: TFunction<"editor">, status: ChatAttachmentRef["status"], errorCode: string | null): string | undefined
  {
    if (status !== "invalid") {
      return undefined;
    }

    const key = errorCode === null ? undefined : ATTACHMENT_REJECTION_REASON_KEYS[errorCode as ReferenceImageIssueCode];

    return key === undefined ? t("chat.attachmentInvalid") : t(key);
  }
}
