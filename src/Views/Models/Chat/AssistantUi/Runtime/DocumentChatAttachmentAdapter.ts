import type { AttachmentAdapter, CompleteAttachment, PendingAttachment, ThreadUserMessagePart } from "@assistant-ui/react";

import { DocumentReadEncoding } from "@/Application/Agents/Models/DocumentReadEncoding";
import { ChatDocumentPreparer } from "@/Application/Chat/Documents/ChatDocumentPreparer";
import { ReferenceImagePreparer } from "@/Application/Chat/Images/ReferenceImagePreparer";
import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ChatAttachmentSourceStore } from "@/Application/Chat/Persistence/ChatAttachmentSourceStore";
import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";
import type { WorkspaceFileSink } from "@/Application/Projects/Files/Interfaces/WorkspaceFileSink";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { IMAGE_LAYER_ENCODING } from "@/Views/Lib/Raster/Config/ImageLayerEncoding";
import { RasterImageNormalizer } from "@/Views/Lib/Raster/RasterImageNormalizer";

import { CHAT_SVG_MEDIA_TYPE, CHAT_UNPLACEABLE_MEDIA_TYPES } from "../Config/ChatAttachmentSourceConfig";
import { ACCEPT, SVG_FILE_EXTENSION } from "../Config/DocumentChatAttachmentConfig";
import { DOCUMENT_CHAT_METADATA_KEY } from "../Config/DocumentChatMetadataConfig";
import { ChatAttachmentRefusedError } from "./ChatAttachmentRefusedError";
import { ChatSvgAttachmentPreparer } from "./ChatSvgAttachmentPreparer";
import { WorkspaceFileSendBatch } from "./WorkspaceFileSendBatch";

// Original file bytes and paths never enter chat rows.
export class DocumentChatAttachmentAdapter implements AttachmentAdapter
{
  readonly accept = ACCEPT;
  private readonly preparer = new ReferenceImagePreparer();
  private readonly svgPreparer = new ChatSvgAttachmentPreparer(this.preparer);
  private readonly sources: ChatAttachmentSourceStore;
  private readonly files: (() => WorkspaceFileSink | null) | null;
  private readonly batch = new WorkspaceFileSendBatch();
  private readonly staged = new Set<string>();

  constructor(sources: ChatAttachmentSourceStore, files: (() => WorkspaceFileSink | null) | null = null)
  {
    this.sources = sources;
    this.files = files;
  }

  async add(state: { file: File }): Promise<PendingAttachment>
  {
    if (state.file.type === CHAT_SVG_MEDIA_TYPE || state.file.name.toLowerCase().endsWith(SVG_FILE_EXTENSION)) {
      return this.addSvg(state.file);
    }

    if (!state.file.type.startsWith("image/") && !/\.(png|jpe?g|webp|gif)$/i.test(state.file.name)) {
      try {
        const document = await ChatDocumentPreparer.prepare(state.file);

        return {
          id: document.id,
          type: "document",
          name: document.name,
          file: state.file,
          status: { type: "requires-action", reason: "composer-send" },
          content: [{ type: "file", data: "", mimeType: document.mediaType, filename: document.name, providerMetadata: { nosvg: { attachment: DocumentChatAttachmentAdapter.metadata(document) } } }],
        };
      } catch (error) {
        const code = error instanceof Error ? error.message : "decode-failed";

        return DocumentChatAttachmentAdapter.failed(state.file, state.file.name, code, "document");
      }
    }

    let bytes: Uint8Array;

    try {
      bytes = new Uint8Array(await state.file.arrayBuffer());
    } catch {
      return DocumentChatAttachmentAdapter.failed(state.file, state.file.name, "decode-failed");
    }

    const result = await this.preparer.prepare({ name: state.file.name, mimeType: state.file.type, bytes });

    if ("rejection" in result) {
      return DocumentChatAttachmentAdapter.failed(state.file, result.rejection.name, result.rejection.code);
    }

    if (result.attachment.status === "invalid") {
      return DocumentChatAttachmentAdapter.failed(state.file, result.attachment.name, result.attachment.errorCode ?? "thumbnail-unavailable");
    }

    if (!this.keepsFiles()) {
      await this.stageRaster(state.file, result.attachment);
      this.staged.add(result.attachment.id);
    }

    return {
      id: result.attachment.id,
      type: "image",
      name: result.attachment.name,
      file: state.file,
      status: { type: "requires-action", reason: "composer-send" },
      content: [DocumentChatAttachmentAdapter.part(result.attachment)],
    };
  }

  async send(attachment: PendingAttachment): Promise<CompleteAttachment>
  {
    const complete: CompleteAttachment = { ...attachment, status: { type: "complete" }, content: [...(attachment.content ?? [])] };
    const sink = this.staged.delete(attachment.id) ? null : this.files?.() ?? null;

    if (sink === null) {
      return complete;
    }

    const bytes = Promise.resolve(attachment.file).then(async (file) => new Uint8Array(await file.arrayBuffer()));
    const added = await this.batch.add(sink, { name: attachment.file.name, bytes });

    if (added === null) {
      throw new ChatAttachmentRefusedError(attachment.name);
    }

    return DocumentChatAttachmentAdapter.asProjectFile(complete, added);
  }

  private static asProjectFile(attachment: CompleteAttachment, file: WorkspaceFile): CompleteAttachment
  {
    const content = attachment.content.map((part) => {
      if (part.type !== "image" && part.type !== "file") {
        return part;
      }

      const nosvg = part.providerMetadata?.[DOCUMENT_CHAT_METADATA_KEY] as { readonly attachment?: Record<string, unknown> } | undefined;

      if (nosvg?.attachment === undefined) {
        return part;
      }

      return { ...part, filename: file.name, providerMetadata: { ...part.providerMetadata, [DOCUMENT_CHAT_METADATA_KEY]: { attachment: { ...nosvg.attachment, name: file.name, fileId: file.id } } } };
    });

    return { ...attachment, name: file.name, content };
  }

  remove(attachment: PendingAttachment): Promise<void>
  {
    this.staged.delete(attachment.id);

    return Promise.resolve();
  }

  private keepsFiles(): boolean
  {
    return (this.files?.() ?? null) !== null;
  }

  private async addSvg(file: File): Promise<PendingAttachment>
  {
    try {
      const prepared = await this.svgPreparer.prepare(file);

      if (prepared.source !== null && !this.keepsFiles()) {
        this.sources.stage(prepared.source);
        this.staged.add(prepared.attachment.id);
      }

      return {
        id: prepared.attachment.id,
        type: "image",
        name: prepared.attachment.name,
        file,
        status: { type: "requires-action", reason: "composer-send" },
        content: [DocumentChatAttachmentAdapter.part(prepared.attachment)],
      };
    } catch (error) {
      return DocumentChatAttachmentAdapter.failed(file, file.name, error instanceof Error ? error.message : "decode-failed");
    }
  }

  private async stageRaster(file: File, attachment: ChatAttachmentRef): Promise<void>
  {
    if (CHAT_UNPLACEABLE_MEDIA_TYPES.includes(attachment.mediaType)) {
      return;
    }

    try {
      const raster = await RasterImageNormalizer.normalize(file, IMAGE_LAYER_ENCODING);

      const source: ChatAttachmentSourceRecord = {
        attachmentId: attachment.id,
        kind: "raster",
        mediaType: raster.mediaType,
        width: raster.width,
        height: raster.height,
        data: DocumentReadEncoding.encodeBase64(raster.bytes),
      };

      this.sources.stage(source);
    } catch (error) {
      console.warn("[nosvg] chat attachment could not be kept at layer quality", error);
    }
  }

  private static part(attachment: ChatAttachmentRef): ThreadUserMessagePart
  {
    const image = attachment.thumbnailDataUrl ?? attachment.modelDataUrl ?? "";

    return { type: "image", image, filename: attachment.name, providerMetadata: { nosvg: { attachment: DocumentChatAttachmentAdapter.metadata(attachment) } } };
  }

  private static metadata(attachment: ChatAttachmentRef): Record<string, string | number | null>
  {
    return {
      id: attachment.id,
      name: attachment.name,
      mediaType: attachment.mediaType,
      sizeBytes: attachment.sizeBytes,
      width: attachment.width,
      height: attachment.height,
      thumbnailDataUrl: attachment.thumbnailDataUrl,
      modelDataUrl: attachment.modelDataUrl,
      documentText: attachment.documentText ?? null,
      status: attachment.status,
      errorCode: attachment.errorCode,
    };
  }

  private static failed(file: File, name: string, code: string, type: "image" | "document" = "image"): PendingAttachment
  {
    return {
      id: crypto.randomUUID(),
      type,
      name,
      file,
      status: { type: "incomplete", reason: "error", message: code },
    };
  }
}
