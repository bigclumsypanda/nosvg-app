import { CHAT_DOCUMENT_MAX_CHARS, CHAT_DOCUMENT_TYPES } from "../Config/ChatDocumentConfig";
import { CHAT_LIMITS } from "../Config/ChatLimits";
import type { ChatAttachmentInput } from "../Interfaces/ChatAttachmentInput";
import type { ChatAttachmentRef } from "../Interfaces/ChatAttachmentRef";

export class ChatAttachmentFactory
{
  static create(input: ChatAttachmentInput): ChatAttachmentRef
  {
    const baseName = input.name.split(/[\\/]/).pop() ?? input.name;
    const cleanName = baseName.trim().slice(0, 128) || "attachment";
    const size = ChatAttachmentFactory.boundedSize(input.sizeBytes);
    const isDocument = Object.values(CHAT_DOCUMENT_TYPES).some((type) => type === input.mediaType);
    const thumbnail = isDocument ? null : ChatAttachmentFactory.boundedDataUrl(input.thumbnailDataUrl, CHAT_LIMITS.thumbnailMaxChars);
    const model = isDocument ? null : ChatAttachmentFactory.boundedDataUrl(input.modelDataUrl, CHAT_LIMITS.modelDataUrlMaxChars);
    const status = input.status === "invalid" ? "invalid" : "ready";
    const errorCode = ChatAttachmentFactory.errorCode(input.errorCode, status);

    return {
      id: crypto.randomUUID(),
      name: cleanName,
      mediaType: input.mediaType.slice(0, 128) || "image/png",
      sizeBytes: size,
      width: ChatAttachmentFactory.dimension(input.width),
      height: ChatAttachmentFactory.dimension(input.height),
      thumbnailDataUrl: thumbnail,
      modelDataUrl: model,
      documentText: isDocument ? input.documentText?.slice(0, CHAT_DOCUMENT_MAX_CHARS + 32) ?? null : null,
      status,
      errorCode,
    };
  }

  private static boundedSize(value: number | null | undefined): number | null
  {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return null;
    }

    return Math.max(0, Math.min(value, CHAT_LIMITS.attachmentMaxBytes));
  }

  private static boundedDataUrl(value: string | null | undefined, maxChars: number): string | null
  {
    if (typeof value !== "string") {
      return null;
    }

    if (!value.startsWith("data:image/")) {
      return null;
    }

    if (value.length > maxChars) {
      return null;
    }

    return value;
  }

  private static dimension(value: number | null | undefined): number | null
  {
    if (!ChatAttachmentFactory.isDimension(value)) {
      return null;
    }

    return value;
  }

  private static isDimension(value: number | null | undefined): value is number
  {
    return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 32768;
  }

  private static errorCode(value: string | null | undefined, status: ChatAttachmentRef["status"]): string | null
  {
    if (status !== "invalid") {
      return null;
    }

    if (typeof value !== "string" || value.length === 0) {
      return null;
    }

    return value.slice(0, 64);
  }
}
