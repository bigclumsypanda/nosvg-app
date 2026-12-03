import { WORKSPACE_FILE_ID_PATTERN } from "@/Domain/Project/Config/WorkspaceFileConfig";

import { CHAT_DOCUMENT_MAX_CHARS, CHAT_DOCUMENT_TYPES } from "../Config/ChatDocumentConfig";
import { CHAT_LIMITS } from "../Config/ChatLimits";

import type { ChatAttachmentRef } from "../Interfaces/ChatAttachmentRef";

export class ChatAttachmentSanitizer
{
  static sanitize(entry: unknown): ChatAttachmentRef | null
  {
    if (typeof entry !== "object" || entry === null) {
      return null;
    }

    const candidate = entry as Partial<ChatAttachmentRef>;

    if (typeof candidate.id !== "string" || candidate.id.length === 0) {
      return null;
    }

    const mediaType = ChatAttachmentSanitizer.mediaType(candidate.mediaType);
    const isDocument = Object.values(CHAT_DOCUMENT_TYPES).some((type) => type === mediaType);
    const thumbnail = isDocument ? null : ChatAttachmentSanitizer.dataUrl(candidate.thumbnailDataUrl, CHAT_LIMITS.thumbnailMaxChars);
    const model = isDocument ? null : ChatAttachmentSanitizer.dataUrl(candidate.modelDataUrl, CHAT_LIMITS.modelDataUrlMaxChars);
    const documentText = ChatAttachmentSanitizer.documentText(candidate.documentText, mediaType);
    const invalid = thumbnail === null && model === null && documentText === null;
    const status = ChatAttachmentSanitizer.status(invalid, candidate.status);

    return {
      id: candidate.id.slice(0, 128),
      name: ChatAttachmentSanitizer.displayName(candidate.name),
      mediaType,
      sizeBytes: ChatAttachmentSanitizer.sizeBytes(candidate.sizeBytes),
      width: ChatAttachmentSanitizer.dimension(candidate.width),
      height: ChatAttachmentSanitizer.dimension(candidate.height),
      thumbnailDataUrl: thumbnail,
      modelDataUrl: model,
      documentText,
      status,
      errorCode: ChatAttachmentSanitizer.errorCode(status, candidate.errorCode),
      ...ChatAttachmentSanitizer.fileId(candidate.fileId),
    };
  }

  private static fileId(value: unknown): Pick<ChatAttachmentRef, "fileId">
  {
    return typeof value === "string" && WORKSPACE_FILE_ID_PATTERN.test(value) ? { fileId: value } : {};
  }

  private static dataUrl(value: unknown, maxChars: number): string | null
  {
    if (typeof value !== "string" || !value.startsWith("data:image/")) {
      return null;
    }

    return value.length <= maxChars ? value : null;
  }

  private static displayName(value: unknown): string
  {
    if (typeof value !== "string") {
      return "image";
    }

    const basename = value.split(/[\\/]/).pop() ?? "";

    return basename.trim().slice(0, 128) || "image";
  }

  private static mediaType(value: unknown): string
  {
    if (typeof value === "string" && Object.values(CHAT_DOCUMENT_TYPES).some((type) => type === value)) {
      return value;
    }

    if (typeof value !== "string" || !value.startsWith("image/")) {
      return "image/png";
    }

    return value.slice(0, 128);
  }

  private static documentText(value: unknown, mediaType: string): string | null
  {
    if (!Object.values(CHAT_DOCUMENT_TYPES).some((type) => type === mediaType)) {
      return null;
    }

    return typeof value === "string" && value.length > 0 ? value.slice(0, CHAT_DOCUMENT_MAX_CHARS + 32) : null;
  }

  private static sizeBytes(value: unknown): number | null
  {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return null;
    }

    return Math.max(0, Math.min(value, CHAT_LIMITS.attachmentMaxBytes));
  }

  private static status(invalid: boolean, value: unknown): ChatAttachmentRef["status"]
  {
    if (invalid || value === "invalid") {
      return "invalid";
    }

    return "ready";
  }

  private static errorCode(status: ChatAttachmentRef["status"], value: unknown): string | null
  {
    if (status !== "invalid") {
      return null;
    }

    if (typeof value !== "string" || value.length === 0) {
      return "unavailable";
    }

    return value.slice(0, 64);
  }

  private static dimension(value: unknown): number | null
  {
    if (!ChatAttachmentSanitizer.isDimension(value)) {
      return null;
    }

    return value;
  }

  private static isDimension(value: unknown): value is number
  {
    return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 32768;
  }
}
