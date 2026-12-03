import { DEFAULT_REFERENCE_IMAGE_LIMITS } from "../Config/ReferenceImageDefaults";
import type { BrowserFileLike } from "../Interfaces/BrowserFileLike";
import type { PrepareFilesResult } from "../Interfaces/PrepareFilesResult";
import type { PrepareReferenceImageOptions } from "../Interfaces/PrepareReferenceImageOptions";
import type { ReferenceImageByteInput } from "../Interfaces/ReferenceImageByteInput";
import type { ReferenceImageDecoder } from "../Interfaces/ReferenceImageDecoder";
import type { ReferenceImageDerivatives } from "../Interfaces/ReferenceImageDerivatives";
import type { ReferenceImageLimits } from "../Interfaces/ReferenceImageLimits";
import type { ReferenceImageRejection } from "../Interfaces/ReferenceImageRejection";
import { ChatAttachmentFactory } from "../Messages/ChatAttachmentFactory";
import type { PrepareReferenceImageResult } from "../Types/PrepareReferenceImageResult";
import { BrowserReferenceImageDecoder } from "./BrowserReferenceImageDecoder";
import { ImageDimensionProbe } from "./ImageDimensionProbe";
import { ReferenceImageValidator } from "./ReferenceImageValidator";

export class ReferenceImagePreparer
{
  private readonly decoder: ReferenceImageDecoder;
  private readonly limits: ReferenceImageLimits;

  constructor(options: PrepareReferenceImageOptions = {})
  {
    this.decoder = options.decoder ?? new BrowserReferenceImageDecoder();
    this.limits = options.limits ?? DEFAULT_REFERENCE_IMAGE_LIMITS;
  }

  async prepare(input: ReferenceImageByteInput): Promise<PrepareReferenceImageResult>
  {
    const name = ReferenceImagePreparer.displayName(input.name);
    const validation = ReferenceImageValidator.validate(input, this.limits);

    if ("rejection" in validation) {
      return { rejection: { name, code: validation.rejection } };
    }

    const probed = ImageDimensionProbe.probe(input.bytes);

    if (probed !== null && this.exceedsLimits(probed.width, probed.height)) {
      return { rejection: { name, code: "too-many-pixels" } };
    }

    let derivatives: ReferenceImageDerivatives;

    try {
      derivatives = await this.decoder.decode({
        bytes: input.bytes,
        kind: validation.valid.kind,
        mediaType: validation.valid.mediaType,
      });
    } catch {
      return { rejection: { name, code: "decode-failed" } };
    }

    // Authoritative post-decode dimension check before any canvas allocation; a wrong or missing header probe must not bypass it.
    if (this.exceedsLimits(derivatives.width, derivatives.height)) {
      return { rejection: { name, code: "too-many-pixels" } };
    }

    if (derivatives.thumbnailDataUrl === null && derivatives.modelDataUrl === null) {
      return {
        attachment: ChatAttachmentFactory.create({
          name,
          mediaType: validation.valid.mediaType,
          sizeBytes: input.bytes.length,
          width: derivatives.width,
          height: derivatives.height,
          thumbnailDataUrl: null,
          modelDataUrl: null,
          status: "invalid",
          errorCode: "thumbnail-unavailable",
        }),
      };
    }

    return {
      attachment: ChatAttachmentFactory.create({
        name,
        mediaType: validation.valid.mediaType,
        sizeBytes: input.bytes.length,
        width: derivatives.width,
        height: derivatives.height,
        thumbnailDataUrl: derivatives.thumbnailDataUrl,
        modelDataUrl: derivatives.modelDataUrl,
        status: "ready",
        errorCode: null,
      }),
    };
  }

  async prepareFiles(files: Iterable<BrowserFileLike>, existingCount: number): Promise<PrepareFilesResult>
  {
    const attachments: ReturnType<typeof ChatAttachmentFactory.create>[] = [];
    const rejected: ReferenceImageRejection[] = [];
    const remaining = Math.max(0, this.limits.maxImagesPerTurn - existingCount);

    for (const [index, file] of [...files].entries()) {
      if (index >= remaining) {
        rejected.push({ name: ReferenceImagePreparer.displayName(file.name), code: "too-many" });
        continue;
      }

      let bytes: Uint8Array;

      try {
        bytes = new Uint8Array(await file.arrayBuffer());
      } catch {
        rejected.push({
          name: ReferenceImagePreparer.displayName(file.name),
          code: "decode-failed",
        });

        continue;
      }

      const result = await this.prepare({ name: file.name, mimeType: file.type, bytes });

      if ("rejection" in result) {
        rejected.push(result.rejection);
      } else {
        attachments.push(result.attachment);
      }
    }

    return { attachments, rejected };
  }

  private exceedsLimits(width: number, height: number): boolean
  {
    return (
      !Number.isFinite(width)
      || !Number.isFinite(height)
      || width <= 0
      || height <= 0
      || width > this.limits.maxDimension
      || height > this.limits.maxDimension
      || width * height > this.limits.maxPixels
    );
  }

  private static displayName(name: string): string
  {
    const baseName = name.split(/[\\/]/).pop() ?? name;

    return baseName.trim().slice(0, 128) || "image";
  }
}
