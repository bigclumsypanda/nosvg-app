import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { MagnifierRequest } from "@/Application/Chat/Interfaces/MagnifierRequest";
import type { MagnifierSource } from "@/Application/Chat/Types/MagnifierSource";
import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";

import { CHAT_ATTACHMENT_TOOL_CONFIG } from "../Config/ChatAttachmentToolConfig";
import type { ChatAttachmentEntry } from "../Interfaces/ChatAttachmentEntry";
import type { ChatAttachmentSummary } from "../Interfaces/ChatAttachmentSummary";
import type { ChatAttachmentToolDependencies } from "../Interfaces/ChatAttachmentToolDependencies";
import { DocumentReadEncoding } from "../Models/DocumentReadEncoding";
import { MagnifiedPictureOutcome } from "../Models/MagnifiedPictureOutcome";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";

export class ChatAttachmentReadHandlers
{
  static list(dependencies: ChatAttachmentToolDependencies): NoSvgToolOutcome
  {
    const entries = dependencies.attachments();

    return {
      ok: true,
      summary: entries.length === 0 ? "this chat has no attachments" : `${entries.length} attachment(s) in this chat`,
      data: { attachments: entries.map((entry) => ChatAttachmentReadHandlers.describe(entry)) },
    };
  }

  static async view(dependencies: ChatAttachmentToolDependencies, attachmentId: string, magnifier: MagnifierRequest | null = null): Promise<NoSvgToolOutcome>
  {
    const entry = ChatAttachmentReadHandlers.find(dependencies, attachmentId);

    if (entry === null) {
      return ChatAttachmentReadHandlers.unknown(attachmentId);
    }

    const details = ChatAttachmentReadHandlers.describe(entry);
    const text = entry.ref.documentText ?? null;

    if (text !== null) {
      return { ok: true, summary: `document ${entry.ref.name}`, data: { ...details, text: text.slice(0, CHAT_ATTACHMENT_TOOL_CONFIG.documentExcerptChars) } };
    }

    if (magnifier !== null) {
      return ChatAttachmentReadHandlers.magnify(dependencies, entry, details, magnifier);
    }

    const image = ChatAttachmentReadHandlers.image(entry.ref.modelDataUrl);

    if (image === null) {
      return { ok: false, error: `attachment '${attachmentId}' has no picture to show (${entry.ref.errorCode ?? "unavailable"})` };
    }

    return { ok: true, summary: `${details.kind} ${entry.ref.name}`, data: { ...details, image } };
  }

  private static async magnify(dependencies: ChatAttachmentToolDependencies, entry: ChatAttachmentEntry, details: ChatAttachmentSummary, request: MagnifierRequest): Promise<NoSvgToolOutcome>
  {
    const source = await dependencies.loadSource(entry.ref.id);

    if (source === null) {
      return { ok: false, error: `attachment '${entry.ref.id}' has no full-size copy to magnify; call view_chat_attachment without region, grid or pick` };
    }

    const { width, height } = entry.ref;
    const space = width !== null && height !== null ? { width, height } : { width: source.width, height: source.height };

    try {
      const picture = ChatAttachmentReadHandlers.magnifierSource(source);

      return MagnifiedPictureOutcome.create(entry.ref.name, { ...details }, await dependencies.magnifier.magnify(picture, { ...request, space }));
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private static magnifierSource(source: ChatAttachmentSourceRecord): MagnifierSource
  {
    if (source.kind === "svg") {
      return { kind: "svg", svg: source.data };
    }

    return { kind: "raster", bytes: DocumentReadEncoding.decodeBase64(source.data), mediaType: source.mediaType };
  }

  static find(dependencies: ChatAttachmentToolDependencies, attachmentId: string): ChatAttachmentEntry | null
  {
    return dependencies.attachments().find((entry) => entry.ref.id === attachmentId) ?? null;
  }

  static unknown(attachmentId: string): NoSvgToolOutcome
  {
    return { ok: false, error: `attachment '${attachmentId}' is not in this chat; call list_chat_attachments for the ids` };
  }

  private static describe(entry: ChatAttachmentEntry): ChatAttachmentSummary
  {
    const kind = ChatAttachmentReadHandlers.kindOf(entry.ref);

    return {
      attachmentId: entry.ref.id,
      name: entry.ref.name,
      kind,
      mediaType: entry.ref.mediaType,
      width: entry.ref.width,
      height: entry.ref.height,
      message: entry.current ? "this message" : "an earlier message",
      placeable: kind !== "document" && entry.ref.status === "ready" && !CHAT_ATTACHMENT_TOOL_CONFIG.unplaceableMediaTypes.includes(entry.ref.mediaType),
    };
  }

  private static kindOf(ref: ChatAttachmentRef): ChatAttachmentSummary["kind"]
  {
    if (ref.documentText !== undefined && ref.documentText !== null) {
      return "document";
    }

    return ref.mediaType === CHAT_ATTACHMENT_TOOL_CONFIG.svgMediaType ? "svg" : "image";
  }

  private static image(dataUrl: string | null): { readonly mediaType: string; readonly dataBase64: string } | null
  {
    const match = dataUrl === null ? null : CHAT_ATTACHMENT_TOOL_CONFIG.imageDataUrl.exec(dataUrl);

    if (match?.[1] === undefined || match[2] === undefined) {
      return null;
    }

    return { mediaType: match[1], dataBase64: match[2] };
  }
}
