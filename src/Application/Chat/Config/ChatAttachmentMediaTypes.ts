import { CHAT_DOCUMENT_TYPES } from "./ChatDocumentConfig";

export const CHAT_ATTACHMENT_MEDIA_TYPES: Readonly<Record<string, string>> = {
  ...CHAT_DOCUMENT_TYPES,
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};
