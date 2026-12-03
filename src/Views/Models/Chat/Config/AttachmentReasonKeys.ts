import type { ReferenceImageIssueCode } from "@/Application/Chat/Types/ReferenceImageIssueCode";

export const ATTACHMENT_REJECTION_REASON_KEYS: Record<ReferenceImageIssueCode, string> = {
  "unsupported-format": "chat.reasonUnsupported",
  "svg-not-allowed": "chat.reasonSvg",
  "signature-mismatch": "chat.reasonMismatch",
  "too-large": "chat.reasonTooLarge",
  "too-many-pixels": "chat.reasonPixels",
  "decode-failed": "chat.reasonDecode",
  "thumbnail-unavailable": "chat.attachmentInvalid",
  "too-many": "chat.reasonCount",
  "turn-limits": "chat.reasonAggregate",
};
