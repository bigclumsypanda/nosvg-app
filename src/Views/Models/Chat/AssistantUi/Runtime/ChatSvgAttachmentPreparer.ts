import { CHAT_LIMITS } from "@/Application/Chat/Config/ChatLimits";
import type { ReferenceImagePreparer } from "@/Application/Chat/Images/ReferenceImagePreparer";
import { SvgCanvasReader } from "@/Application/Documents/Import/SvgCanvasReader";
import { SvgSanitizer } from "@/Application/Documents/Sanitize/SvgSanitizer";
import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { CanvasFontEmbedding } from "@/Views/Lib/Fonts/CanvasFontEmbedding";
import type { NormalizedRaster } from "@/Views/Lib/Raster/Interfaces/NormalizedRaster";
import { RasterImageNormalizer } from "@/Views/Lib/Raster/RasterImageNormalizer";

import { CHAT_SVG_MEDIA_TYPE, CHAT_SVG_PREVIEW_ENCODING } from "../Config/ChatAttachmentSourceConfig";
import type { PreparedChatAttachment } from "../Interfaces/PreparedChatAttachment";

// An attached SVG is untrusted: sanitize once with the import pipeline; the model sees a rendered picture, never markup.
export class ChatSvgAttachmentPreparer
{
  private readonly preparer: ReferenceImagePreparer;
  private readonly maxBytes: number;

  constructor(preparer: ReferenceImagePreparer, maxBytes: number = CHAT_LIMITS.attachmentMaxBytes)
  {
    this.preparer = preparer;
    this.maxBytes = maxBytes;
  }

  async prepare(file: File): Promise<PreparedChatAttachment>
  {
    if (file.size === 0 || file.size > this.maxBytes) {
      throw new Error("too-large");
    }

    const sanitized = SvgSanitizer.sanitize(await file.text());

    if (sanitized.errors.length > 0 || sanitized.svg.trim().length === 0) {
      throw new Error("svg-rejected");
    }

    const root = SvgTreeParser.parse(sanitized.svg).root;
    const { viewBox } = SvgCanvasReader.canvasFromSvg(root).canvas;
    const preview = await this.preview(root, viewBox);
    const prepared = await this.preparer.prepare({ name: file.name, mimeType: preview.mediaType, bytes: preview.bytes });

    if ("rejection" in prepared) {
      throw new Error(prepared.rejection.code);
    }

    const width = Math.max(1, Math.round(viewBox.width));
    const height = Math.max(1, Math.round(viewBox.height));
    const attachment = { ...prepared.attachment, mediaType: CHAT_SVG_MEDIA_TYPE, sizeBytes: file.size, width, height };

    return {
      attachment,
      source: { attachmentId: attachment.id, kind: "svg", mediaType: CHAT_SVG_MEDIA_TYPE, width, height, data: sanitized.svg },
    };
  }

  private async preview(root: SvgElement, viewBox: ViewBox): Promise<NormalizedRaster>
  {
    const scale = CHAT_SVG_PREVIEW_ENCODING.maxDimension / Math.max(viewBox.width, viewBox.height, 1);

    const attrs: (readonly [string, string])[] = [
      ...root.attrs.filter(([name]) => name !== "width" && name !== "height"),
      ["width", String(Math.round(viewBox.width * scale))],
      ["height", String(Math.round(viewBox.height * scale))],
    ];

    const markup = CanvasFontEmbedding.apply(SvgSerializer.serialize({ root: { ...root, attrs }, trailing: "" }));

    return RasterImageNormalizer.normalize(new Blob([markup], { type: CHAT_SVG_MEDIA_TYPE }), CHAT_SVG_PREVIEW_ENCODING);
  }
}
