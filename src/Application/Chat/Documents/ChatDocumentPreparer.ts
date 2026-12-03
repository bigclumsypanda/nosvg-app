import { CHAT_DOCUMENT_MAX_CHARS, CHAT_DOCUMENT_MAX_PAGES, CHAT_DOCUMENT_TYPES } from "../Config/ChatDocumentConfig";
import { CHAT_LIMITS } from "../Config/ChatLimits";
import type { ChatAttachmentRef } from "../Interfaces/ChatAttachmentRef";
import { ChatAttachmentFactory } from "../Messages/ChatAttachmentFactory";
import { DocumentTextExtractor } from "./DocumentTextExtractor";

export class ChatDocumentPreparer
{
  static async prepare(file: File): Promise<ChatAttachmentRef>
  {
    const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    const mediaType = CHAT_DOCUMENT_TYPES[extension as keyof typeof CHAT_DOCUMENT_TYPES];

    if (mediaType === undefined) {
      throw new Error("unsupported-document");
    }

    if (file.size === 0 || file.size > CHAT_LIMITS.attachmentMaxBytes) {
      throw new Error("too-large");
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = await DocumentTextExtractor.extract(bytes, mediaType, { maxPages: CHAT_DOCUMENT_MAX_PAGES, maxChars: CHAT_DOCUMENT_MAX_CHARS });

    if (text.trim().length === 0) {
      throw new Error("empty-document");
    }

    return ChatAttachmentFactory.create({
      name: file.name,
      mediaType,
      sizeBytes: bytes.length,
      documentText: text.length > CHAT_DOCUMENT_MAX_CHARS ? `${text.slice(0, CHAT_DOCUMENT_MAX_CHARS)}\n[Document truncated]` : text,
    });
  }
}
