import { DEFAULT_REFERENCE_IMAGE_LIMITS } from "../Config/ReferenceImageDefaults";
import { SUPPORTED_MEDIA_TYPES } from "../Config/ReferenceImageMediaTypes";
import type { ReferenceImageByteInput } from "../Interfaces/ReferenceImageByteInput";
import type { ReferenceImageLimits } from "../Interfaces/ReferenceImageLimits";
import type { ReferenceImageValidationResult } from "../Types/ReferenceImageValidationResult";
import type { SupportedReferenceImageKind } from "../Types/SupportedReferenceImageKind";
import { ImageSignatureDetector } from "./ImageSignatureDetector";

export class ReferenceImageValidator
{
  static validate(input: ReferenceImageByteInput, limits: ReferenceImageLimits = DEFAULT_REFERENCE_IMAGE_LIMITS): ReferenceImageValidationResult
  {
    if (input.bytes.length === 0 || input.bytes.length > limits.maxBytes) {
      return { rejection: "too-large" };
    }

    const kind = ImageSignatureDetector.detect(input.bytes);

    if (kind === "svg") {
      return { rejection: "svg-not-allowed" };
    }

    if (kind === "unknown") {
      return { rejection: "unsupported-format" };
    }

    const declared = input.mimeType.toLowerCase().split(";")[0]?.trim() ?? "";

    if (declared === "" || declared === "application/octet-stream") {
      return { valid: { kind, mediaType: SUPPORTED_MEDIA_TYPES[kind] } };
    }

    const expected = SUPPORTED_MEDIA_TYPES[kind];
    const jpegAlias = kind === "jpeg" && (declared === "image/jpg" || declared === "image/pjpeg");

    if (declared === expected || jpegAlias) {
      return { valid: { kind, mediaType: expected } };
    }

    const declaredKind = ReferenceImageValidator.kindForMediaType(declared);

    if (declaredKind !== undefined && declaredKind !== kind) {
      return { rejection: "signature-mismatch" };
    }

    return { valid: { kind, mediaType: expected } };
  }

  private static kindForMediaType(mediaType: string): SupportedReferenceImageKind | undefined
  {
    const entries = Object.entries(SUPPORTED_MEDIA_TYPES) as [
      SupportedReferenceImageKind,
      string,
    ][];

    return entries.find(([, value]) => value === mediaType)?.[0];
  }
}
